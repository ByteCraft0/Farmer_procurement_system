const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");
const {
  authenticateToken,
  authorizeRoles,
  JWT_SECRET,
  JWT_ISSUER,
  JWT_AUDIENCE,
} = require("../middleware/auth");

const router = express.Router();

const PUBLIC_REGISTRATION_ROLES = ["farmer", "individual_buyer", "enterprise_buyer"];
const VALID_ROLES = ["farmer", "staff", "admin", "individual_buyer", "enterprise_buyer"];

// Known common / trivial passwords blocked by policy
const COMMON_PASSWORDS = new Set([
  "password",
  "password123",
  "12345678",
  "123456789",
  "qwertyui",
  "admin123",
  "letmein123",
  "agronex123",
  "welcome123",
  "iloveyou",
]);

/**
 * Validates password strength according to NIST SP 800-63B and OWASP standards.
 * - Minimum 8 characters
 * - Maximum 128 characters (prevents bcrypt DoS)
 * - Requires at least one letter and at least one number or special symbol
 * - Rejects common trivial passwords
 */
function validatePasswordPolicy(password) {
  if (!password || typeof password !== "string") {
    return { valid: false, message: "Password is required." };
  }
  if (password.length < 8) {
    return { valid: false, message: "Password must be at least 8 characters long." };
  }
  if (password.length > 128) {
    return { valid: false, message: "Password must not exceed 128 characters." };
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9\W_]/.test(password)) {
    return {
      valid: false,
      message: "Password must contain at least one letter and at least one number or symbol.",
    };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return {
      valid: false,
      message: "Password is too common or easily guessable. Please choose a stronger password.",
    };
  }
  return { valid: true };
}

/**
 * Generates securely signed and pinned JWT access token.
 */
function generateAuthToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      type: "access",
    },
    JWT_SECRET,
    {
      algorithm: "HS256",
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: "7d",
    },
  );
}

// In-memory rate limiting tracker for authentication (brute force & credential stuffing protection)
const authAttemptsMap = new Map();
const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 10;
const MAX_REGISTER_ATTEMPTS = 20;

function checkAuthRateLimit(identifier, maxAttempts = MAX_LOGIN_ATTEMPTS) {
  const now = Date.now();
  const record = authAttemptsMap.get(identifier) || { count: 0, resetTime: now + AUTH_WINDOW_MS };
  if (now > record.resetTime) {
    record.count = 1;
    record.resetTime = now + AUTH_WINDOW_MS;
    authAttemptsMap.set(identifier, record);
    return true;
  }
  if (record.count >= maxAttempts) {
    return false;
  }
  record.count += 1;
  authAttemptsMap.set(identifier, record);
  return true;
}

const authCleanupInterval = setInterval(
  () => {
    const now = Date.now();
    for (const [key, value] of authAttemptsMap.entries()) {
      if (now > value.resetTime) {
        authAttemptsMap.delete(key);
      }
    }
  },
  5 * 60 * 1000,
);
authCleanupInterval.unref();

// =====================================================
// REGISTER (Farmer, Individual Buyer, Enterprise Buyer)
// =====================================================
router.post("/register", async (req, res) => {
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "client";
  if (!checkAuthRateLimit(`reg_${ip}`, MAX_REGISTER_ATTEMPTS)) {
    return res.status(429).json({
      error: "Too many registration attempts from this network. Please try again later.",
    });
  }

  const connection = await db.getConnection();
  try {
    const {
      name,
      phone,
      password,
      role = "farmer",
      preferred_language = "en",
      email,
      // Farmer specific fields
      village,
      address,
      // Individual buyer specific fields
      delivery_address,
      city,
      state,
      pincode,
      // Enterprise buyer specific fields
      company_name,
      business_type,
      gst_number,
      contact_person,
      contact_email,
      contact_phone,
      business_address,
    } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({
        error: "Name, phone, and password are required.",
      });
    }

    // Input sanitization and validation
    const cleanName = String(name).trim();
    const cleanPhone = String(phone).trim().replace(/[\s-]/g, "");

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: "Name must be between 2 and 100 characters." });
    }

    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      return res.status(400).json({
        error: "Valid phone number (10 to 15 digits) is required.",
      });
    }

    // NIST / OWASP password strength validation
    const passwordCheck = validatePasswordPolicy(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        error: passwordCheck.message,
      });
    }

    // PRIVILEGE ESCALATION DEFENSE:
    // Administrative and Staff accounts CANNOT be created through the public registration endpoint.
    // Privileged accounts must be provisioned by an authenticated Administrator via /api/auth/provision-staff.
    if (["staff", "admin"].includes(role)) {
      return res.status(403).json({
        error:
          "Administrative and staff accounts cannot be created through public registration. Contact an administrator for provisioning.",
      });
    }

    if (!PUBLIC_REGISTRATION_ROLES.includes(role)) {
      return res.status(400).json({
        error: `Invalid role. Allowed registration roles: ${PUBLIC_REGISTRATION_ROLES.join(", ")}`,
      });
    }

    if (role === "enterprise_buyer" && !company_name) {
      return res.status(400).json({
        error: "Organization/Company name is required for enterprise buyers.",
      });
    }

    await connection.beginTransaction();

    // Check if phone already exists
    const [existingUsers] = await connection.query("SELECT id FROM users WHERE phone = ?", [
      cleanPhone,
    ]);

    if (existingUsers.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        error: "Phone number is already registered.",
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);

    // Insert user record
    const [userResult] = await connection.query(
      `INSERT INTO users (name, phone, password, role, preferred_language, email)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        cleanName,
        cleanPhone,
        hashedPassword,
        role,
        preferred_language || "en",
        email ? String(email).trim().slice(0, 100) : null,
      ],
    );

    const userId = userResult.insertId;

    // Role-specific profile creation
    if (role === "farmer") {
      const farmerCode = `FAR-${String(userId).padStart(4, "0")}`;
      await connection.query(
        `INSERT INTO farmers (user_id, farmer_id, village, address)
         VALUES (?, ?, ?, ?)`,
        [
          userId,
          farmerCode,
          village ? String(village).trim().slice(0, 100) : null,
          address ? String(address).trim().slice(0, 255) : null,
        ],
      );
    } else if (role === "individual_buyer") {
      await connection.query(
        `INSERT INTO buyer_profiles (user_id, delivery_address, city, state, pincode)
         VALUES (?, ?, ?, ?, ?)`,
        [
          userId,
          delivery_address ? String(delivery_address).trim().slice(0, 255) : null,
          city ? String(city).trim().slice(0, 50) : null,
          state ? String(state).trim().slice(0, 50) : null,
          pincode ? String(pincode).trim().slice(0, 10) : null,
        ],
      );
    } else if (role === "enterprise_buyer") {
      await connection.query(
        `INSERT INTO enterprise_profiles
         (user_id, company_name, business_type, gst_number, contact_person, contact_email, contact_phone, business_address, city, state, pincode, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          userId,
          company_name ? String(company_name).trim().slice(0, 150) : cleanName,
          business_type ? String(business_type).trim().slice(0, 50) : "other",
          gst_number ? String(gst_number).trim().slice(0, 20) : null,
          contact_person ? String(contact_person).trim().slice(0, 100) : cleanName,
          contact_email ? String(contact_email).trim().slice(0, 100) : email || null,
          contact_phone ? String(contact_phone).trim().slice(0, 20) : cleanPhone,
          business_address ? String(business_address).trim().slice(0, 255) : null,
          city ? String(city).trim().slice(0, 50) : null,
          state ? String(state).trim().slice(0, 50) : null,
          pincode ? String(pincode).trim().slice(0, 10) : null,
        ],
      );
    }

    await connection.commit();

    const token = generateAuthToken({ id: userId, role });

    res.status(201).json({
      message: "Account created successfully.",
      token,
      user: {
        id: userId,
        name: cleanName,
        phone: cleanPhone,
        role,
        preferred_language: preferred_language || "en",
        email: email || null,
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error("Registration error:", error.message || error);
    res.status(500).json({ error: "Registration failed. Please try again." });
  } finally {
    connection.release();
  }
});

// =====================================================
// LOGIN (with brute-force rate limiting)
// =====================================================
router.post("/login", async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({
        error: "Phone number and password are required.",
      });
    }

    const cleanPhone = String(phone).trim().replace(/[\s-]/g, "");
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "client";
    const authKey = `login_${ip}_${cleanPhone}`;

    if (!checkAuthRateLimit(authKey, MAX_LOGIN_ATTEMPTS)) {
      return res.status(429).json({
        error: "Too many login attempts. Please wait 15 minutes before trying again.",
      });
    }

    const [users] = await db.query(
      `SELECT id, name, phone, password, role, preferred_language, email
       FROM users
       WHERE phone = ?`,
      [cleanPhone],
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: "Invalid phone number or password.",
      });
    }

    const user = users[0];
    const passwordMatch = await bcrypt.compare(String(password), user.password);

    if (!passwordMatch) {
      return res.status(401).json({
        error: "Invalid phone number or password.",
      });
    }

    // Attach role-specific profile details
    let profileData = null;
    let farmerRecordId = null;

    if (user.role === "farmer") {
      const [farmers] = await db.query(
        "SELECT id, farmer_id, village, address FROM farmers WHERE user_id = ?",
        [user.id],
      );
      if (farmers.length > 0) {
        farmerRecordId = farmers[0].id;
        profileData = farmers[0];
      }
    } else if (user.role === "individual_buyer") {
      const [buyers] = await db.query(
        "SELECT id, delivery_address, city, state, pincode FROM buyer_profiles WHERE user_id = ?",
        [user.id],
      );
      if (buyers.length > 0) profileData = buyers[0];
    } else if (user.role === "enterprise_buyer") {
      const [enterprises] = await db.query(
        `SELECT id, company_name, business_type, gst_number, contact_person, contact_email, contact_phone,
                business_address, city, state, pincode, verification_status
         FROM enterprise_profiles WHERE user_id = ?`,
        [user.id],
      );
      if (enterprises.length > 0) profileData = enterprises[0];
    }

    const token = generateAuthToken(user);

    res.json({
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        preferred_language: user.preferred_language || "en",
        email: user.email,
        farmer_record_id: farmerRecordId,
        profile: profileData,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed. Please check credentials and try again." });
  }
});

// =====================================================
// GET CURRENT USER PROFILE
// =====================================================
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    let profileData = null;
    let farmerRecordId = null;

    if (user.role === "farmer") {
      const [farmers] = await db.query(
        "SELECT id, farmer_id, village, address FROM farmers WHERE user_id = ?",
        [user.id],
      );
      if (farmers.length > 0) {
        farmerRecordId = farmers[0].id;
        profileData = farmers[0];
      }
    } else if (user.role === "individual_buyer") {
      const [buyers] = await db.query(
        "SELECT id, delivery_address, city, state, pincode FROM buyer_profiles WHERE user_id = ?",
        [user.id],
      );
      if (buyers.length > 0) profileData = buyers[0];
    } else if (user.role === "enterprise_buyer") {
      const [enterprises] = await db.query(
        `SELECT id, company_name, business_type, gst_number, contact_person, contact_email, contact_phone,
                business_address, city, state, pincode, verification_status
         FROM enterprise_profiles WHERE user_id = ?`,
        [user.id],
      );
      if (enterprises.length > 0) profileData = enterprises[0];
    }

    res.json({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        preferred_language: user.preferred_language || "en",
        email: user.email,
        farmer_record_id: farmerRecordId,
        profile: profileData,
      },
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    res.status(500).json({ error: "Failed to retrieve user profile." });
  }
});

// =====================================================
// UPDATE USER PROFILE / LANGUAGE PREFERENCE
// =====================================================
router.patch("/profile", authenticateToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const userId = req.user.id;
    const {
      name,
      email,
      preferred_language,
      // Profile fields
      village,
      address,
      delivery_address,
      city,
      state,
      pincode,
      company_name,
      business_type,
      gst_number,
      contact_person,
      contact_email,
      contact_phone,
      business_address,
    } = req.body;

    if (req.body.role && req.body.role !== req.user.role) {
      return res.status(403).json({
        error:
          "User role cannot be modified through profile updates. Privileged roles require administrative provisioning.",
      });
    }

    await connection.beginTransaction();

    // Update user base fields
    const updates = [];
    const params = [];

    if (name) {
      updates.push("name = ?");
      params.push(name);
    }
    if (email !== undefined) {
      updates.push("email = ?");
      params.push(email);
    }
    if (preferred_language) {
      updates.push("preferred_language = ?");
      params.push(preferred_language);
    }

    if (updates.length > 0) {
      params.push(userId);
      await connection.query(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);
    }

    // Update role profile
    if (req.user.role === "farmer") {
      await connection.query(
        `UPDATE farmers SET village = COALESCE(?, village), address = COALESCE(?, address)
         WHERE user_id = ?`,
        [village, address, userId],
      );
    } else if (req.user.role === "individual_buyer") {
      await connection.query(
        `UPDATE buyer_profiles 
         SET delivery_address = COALESCE(?, delivery_address),
             city = COALESCE(?, city),
             state = COALESCE(?, state),
             pincode = COALESCE(?, pincode)
         WHERE user_id = ?`,
        [delivery_address, city, state, pincode, userId],
      );
    } else if (req.user.role === "enterprise_buyer") {
      await connection.query(
        `UPDATE enterprise_profiles
         SET company_name = COALESCE(?, company_name),
             business_type = COALESCE(?, business_type),
             gst_number = COALESCE(?, gst_number),
             contact_person = COALESCE(?, contact_person),
             contact_email = COALESCE(?, contact_email),
             contact_phone = COALESCE(?, contact_phone),
             business_address = COALESCE(?, business_address),
             city = COALESCE(?, city),
             state = COALESCE(?, state),
             pincode = COALESCE(?, pincode)
         WHERE user_id = ?`,
        [
          company_name,
          business_type,
          gst_number,
          contact_person,
          contact_email,
          contact_phone,
          business_address,
          city,
          state,
          pincode,
          userId,
        ],
      );
    }

    await connection.commit();
    res.json({ message: "Profile updated successfully." });
  } catch (error) {
    await connection.rollback();
    console.error("Profile update error:", error);
    res.status(500).json({ error: "Failed to update profile." });
  } finally {
    connection.release();
  }
});

// =====================================================
// PROVISION STAFF / ADMIN (Admin Only)
// Replaces insecure public admin registration secrets
// =====================================================
router.post("/provision-staff", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const { name, phone, password, role, email } = req.body;

    if (!name || !phone || !password || !role) {
      return res.status(400).json({ error: "Name, phone, password, and role are required." });
    }

    if (!["staff", "admin"].includes(role)) {
      return res.status(400).json({ error: "Role must be either 'staff' or 'admin'." });
    }

    const cleanName = String(name).trim();
    const cleanPhone = String(phone).trim().replace(/[\s-]/g, "");

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: "Name must be between 2 and 100 characters." });
    }

    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      return res.status(400).json({ error: "Valid phone number (10 to 15 digits) is required." });
    }

    const passCheck = validatePasswordPolicy(password);
    if (!passCheck.valid) {
      return res.status(400).json({ error: passCheck.message });
    }

    const [existing] = await db.query("SELECT id FROM users WHERE phone = ?", [cleanPhone]);
    if (existing.length > 0) {
      return res.status(409).json({ error: "Phone number is already registered." });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const [result] = await db.query(
      `INSERT INTO users (name, phone, password, role, preferred_language, email)
       VALUES (?, ?, ?, ?, 'en', ?)`,
      [
        cleanName,
        cleanPhone,
        hashedPassword,
        role,
        email ? String(email).trim().slice(0, 100) : null,
      ],
    );

    res.status(201).json({
      message: `Privileged account '${role}' provisioned successfully.`,
      user: {
        id: result.insertId,
        name: cleanName,
        phone: cleanPhone,
        role,
        email: email || null,
      },
    });
  } catch (error) {
    console.error("Staff provisioning error:", error);
    res.status(500).json({ error: "Failed to provision staff account." });
  }
});

// =====================================================
// CHANGE PASSWORD (Authenticated)
// =====================================================
router.post("/change-password", authenticateToken, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const userId = req.user.id;

    if (!current_password || !new_password) {
      return res.status(400).json({ error: "Current password and new password are required." });
    }

    const [users] = await db.query("SELECT password FROM users WHERE id = ?", [userId]);
    if (users.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    const isMatch = await bcrypt.compare(String(current_password), users[0].password);
    if (!isMatch) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }

    const passCheck = validatePasswordPolicy(new_password);
    if (!passCheck.valid) {
      return res.status(400).json({ error: passCheck.message });
    }

    const hashed = await bcrypt.hash(String(new_password), 10);
    await db.query("UPDATE users SET password = ? WHERE id = ?", [hashed, userId]);

    res.json({ message: "Password updated successfully." });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ error: "Failed to update password." });
  }
});

module.exports = router;

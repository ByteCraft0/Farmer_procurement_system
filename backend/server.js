const path = require("path");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const db = require("./db");
const { authenticateToken, authorizeRoles } = require("./middleware/auth");
const {
  generateNextToken,
  advanceServingToken,
  getQueueCycleOverview,
  reconcileAllCentresCycles,
} = require("./services/tokenCycleService");

// Import modular feature routes
const authRoutes = require("./routes/authRoutes");
const marketplaceRoutes = require("./routes/marketplaceRoutes");
const enterpriseRoutes = require("./routes/enterpriseRoutes");
const messageRoutes = require("./routes/messageRoutes");
const aiRoutes = require("./routes/aiRoutes");

const app = express();

// Disable identifying technology header
app.disable("x-powered-by");

// Production Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' http: https:;",
  );
  next();
});

// Trusted CORS Whitelist configuration
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : [
      "http://localhost:8080",
      "http://localhost:3000",
      "http://127.0.0.1:8080",
      "http://127.0.0.1:3000",
    ];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile clients, curl, or automated test suites)
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        return callback(null, true);
      }
      return callback(new Error("CORS policy violation: origin not allowed"));
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Admin-Key"],
  }),
);

// Strict body size limits to prevent memory exhaustion and buffer overflows
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

// API Request Timeout Middleware (30 seconds)
app.use((req, res, next) => {
  res.setTimeout(30000, () => {
    if (!res.headersSent) {
      res.status(504).json({ error: "Request timeout: Operation took too long to complete." });
    }
  });
  next();
});

// =====================================================
// ROOT & HEALTH CHECK
// =====================================================
app.get("/", (req, res) => {
  res.json({
    name: "AGRONEX Hybrid Procurement Platform API",
    status: "running",
    version: "2.0.0",
    channels: [
      "Government Procurement & Live Queue Management",
      "Private Agricultural Marketplace & Direct Negotiation",
      "Enterprise Sourcing & Bulk Procurement",
      "Multilingual AI Communication & Assistant",
    ],
  });
});

// Admin-only system status check (preventing public user info leak)
app.get("/api/test", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT COUNT(*) AS total_users FROM users");
    res.json({ status: "healthy", total_users: rows[0].total_users });
  } catch (error) {
    console.error("Database test error:", error.message || error);
    res.status(500).json({ error: "Database connection failed" });
  }
});

// =====================================================
// MOUNT HYBRID MARKETPLACE & AI ROUTES
// =====================================================
app.use("/api/auth", authRoutes);
app.use("/api/marketplace", marketplaceRoutes);
app.use("/api/enterprise", enterpriseRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/ai", aiRoutes);

// =====================================================
// PRESERVED GOVERNMENT PROCUREMENT SYSTEM
// Retain all existing slot booking, queue, and token management
// =====================================================

// GET CENTRES
app.get("/api/centres", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, location, capacity, contact, created_at, current_token
       FROM centres
       ORDER BY name`,
    );

    const centres = rows.map((centre) => ({
      ...centre,
      avg_minutes: 10,
      current_token: centre.current_token || 0,
      last_token: 0,
    }));

    res.json(centres);
  } catch (error) {
    console.error("Centres error:", error);
    res.status(500).json({ error: "Failed to fetch centres" });
  }
});

// GET SLOTS
app.get("/api/slots", async (req, res) => {
  try {
    const { centre_id, date } = req.query;

    if (!centre_id || !date) {
      return res.status(400).json({ error: "centre_id and date are required" });
    }

    const [existingSlots] = await db.query(
      `SELECT id, centre_id, slot_date, start_time, end_time, capacity, booked, status
       FROM slots
       WHERE centre_id = ? AND slot_date = ?
       ORDER BY start_time`,
      [centre_id, date],
    );

    if (existingSlots.length > 0) {
      return res.json(existingSlots);
    }

    // Default slot timings for new date
    const defaultSlots = [
      ["09:00:00", "10:00:00"],
      ["10:00:00", "11:00:00"],
      ["11:00:00", "12:00:00"],
      ["12:00:00", "13:00:00"],
      ["14:00:00", "15:00:00"],
    ];

    for (const [startTime, endTime] of defaultSlots) {
      await db.query(
        `INSERT INTO slots
         (centre_id, slot_date, start_time, end_time, capacity, booked, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [centre_id, date, startTime, endTime, 20, 0, "available"],
      );
    }

    const [newSlots] = await db.query(
      `SELECT id, centre_id, slot_date, start_time, end_time, capacity, booked, status
       FROM slots
       WHERE centre_id = ? AND slot_date = ?
       ORDER BY start_time`,
      [centre_id, date],
    );

    res.json(newSlots);
  } catch (error) {
    console.error("Slots error:", error);
    res.status(500).json({ error: "Failed to fetch slots" });
  }
});

// GET BOOKINGS (Queue status & Staff management)
app.get("/api/bookings", async (req, res) => {
  try {
    const { centre_id, slot_id } = req.query;
    let sql = `
      SELECT
        b.id,
        b.farmer_id,
        s.centre_id,
        b.slot_id,
        b.token_number,
        b.booking_time,
        b.status
      FROM bookings b
      JOIN slots s ON b.slot_id = s.id
      WHERE 1 = 1
    `;
    const params = [];

    if (centre_id) {
      sql += " AND s.centre_id = ?";
      params.push(centre_id);
    }
    if (slot_id) {
      sql += " AND b.slot_id = ?";
      params.push(slot_id);
    }

    sql += " ORDER BY CAST(REPLACE(b.token_number, 'A-', '') AS UNSIGNED)";

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error("Bookings error:", error);
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
});

// GET FARMER'S OWN BOOKINGS (Authenticated & Ownership Protected)
app.get("/api/bookings/farmer/:userId", authenticateToken, async (req, res) => {
  try {
    const requestedUserId = parseInt(req.params.userId, 10);
    const isOwner = req.user.id === requestedUserId;
    const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);

    if (!isOwner && !isStaffOrAdmin) {
      return res.status(403).json({ error: "Unauthorized access to farmer bookings." });
    }

    const [rows] = await db.query(
      `SELECT b.id, b.farmer_id, s.centre_id, b.slot_id, b.token_number, b.booking_time, b.status
       FROM bookings b
       JOIN slots s ON b.slot_id = s.id
       JOIN farmers f ON b.farmer_id = f.id
       WHERE f.user_id = ?
       ORDER BY b.booking_time DESC`,
      [requestedUserId],
    );

    res.json(rows);
  } catch (error) {
    console.error("Farmer bookings error:", error);
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
});

// CREATE BOOKING (Slot Reservation & Token Generation - IDOR Protected)
app.post(
  "/api/bookings",
  authenticateToken,
  authorizeRoles("farmer", "staff", "admin"),
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { farmer_id, slot_id } = req.body;

      if (!slot_id) {
        return res.status(400).json({ error: "slot_id is required" });
      }

      await connection.beginTransaction();

      // IDOR Prevention & Farmer Record Lookup:
      let farmer;
      if (req.user.role === "farmer") {
        const [farmers] = await connection.query(
          "SELECT id, user_id, farmer_id FROM farmers WHERE user_id = ?",
          [req.user.id],
        );
        if (farmers.length === 0) {
          await connection.rollback();
          return res.status(404).json({ error: "Farmer profile not found" });
        }
        farmer = farmers[0];
        // If farmer_id was passed, it must match the authenticated farmer's records
        if (farmer_id && Number(farmer_id) !== farmer.id && Number(farmer_id) !== req.user.id) {
          await connection.rollback();
          return res
            .status(403)
            .json({ error: "Forbidden: You cannot book slots for other farmers." });
        }
      } else {
        // Staff or Admin booking on behalf of a farmer
        if (!farmer_id) {
          await connection.rollback();
          return res.status(400).json({ error: "farmer_id is required for staff booking" });
        }
        const [farmers] = await connection.query(
          "SELECT id, user_id, farmer_id FROM farmers WHERE user_id = ? OR id = ?",
          [farmer_id, farmer_id],
        );
        if (farmers.length === 0) {
          await connection.rollback();
          return res.status(404).json({ error: "Farmer profile not found" });
        }
        farmer = farmers[0];
      }

      const actualFarmerId = farmer.id;

      // Lock slot row
      const [slots] = await connection.query(
        "SELECT id, centre_id, capacity, booked, status FROM slots WHERE id = ? FOR UPDATE",
        [slot_id],
      );

      if (slots.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Slot not found" });
      }

      const slot = slots[0];

      if (slot.status !== "available") {
        await connection.rollback();
        return res.status(400).json({ error: "This slot is not available" });
      }

      if (slot.booked >= slot.capacity) {
        await connection.rollback();
        return res.status(400).json({ error: "This slot is full" });
      }

      // Check duplicate active booking for this slot
      const [existing] = await connection.query(
        `SELECT id FROM bookings
       WHERE farmer_id = ? AND slot_id = ? AND status NOT IN ('completed', 'cancelled')`,
        [actualFarmerId, slot_id],
      );

      if (existing.length > 0) {
        await connection.rollback();
        return res.status(409).json({ error: "You already have a booking for this slot" });
      }

      // Generate 3-day procurement cycle sequential token (A-001, A-002...)
      const { tokenNumber, cycleId } = await generateNextToken(slot.centre_id, connection);

      const [bookingResult] = await connection.query(
        `INSERT INTO bookings (farmer_id, slot_id, token_number, cycle_id, status)
       VALUES (?, ?, ?, ?, 'booked')`,
        [actualFarmerId, slot_id, tokenNumber, cycleId],
      );

      // Update slot booked count
      const newBooked = Number(slot.booked || 0) + 1;
      const newStatus = newBooked >= slot.capacity ? "full" : "available";

      await connection.query("UPDATE slots SET booked = ?, status = ? WHERE id = ?", [
        newBooked,
        newStatus,
        slot_id,
      ]);

      // Add app notification
      await connection.query(
        `INSERT INTO notifications (user_id, booking_id, type, title, message, status)
       VALUES (?, ?, 'app', ?, ?, 'pending')`,
        [
          farmer.user_id,
          bookingResult.insertId,
          "Slot Booked Successfully",
          `Your slot has been booked successfully. Your token number is ${tokenNumber}.`,
        ],
      );

      await connection.commit();

      res.status(201).json({
        message: "Slot booked successfully",
        booking: {
          id: bookingResult.insertId,
          farmer_id: Number(farmer.user_id),
          centre_id: slot.centre_id,
          slot_id: Number(slot_id),
          token_number: tokenNumber,
          status: "booked",
        },
      });
    } catch (error) {
      await connection.rollback();
      console.error("Booking error:", error);
      res.status(500).json({ error: "Booking failed" });
    } finally {
      connection.release();
    }
  },
);

// MARK BOOKING AS ARRIVED (Ownership & RBAC Protected)
app.patch("/api/bookings/:id/arrive", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);

    // Verify booking ownership
    const [bookings] = await db.query(
      `SELECT b.id, b.farmer_id, f.user_id AS farmer_user_id, b.status
       FROM bookings b
       JOIN farmers f ON b.farmer_id = f.id
       WHERE b.id = ?`,
      [id],
    );

    if (bookings.length === 0) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const booking = bookings[0];
    if (!isStaffOrAdmin && booking.farmer_user_id !== userId) {
      return res
        .status(403)
        .json({ error: "Unauthorized: You can only mark your own bookings as arrived." });
    }

    const [result] = await db.query(
      `UPDATE bookings
       SET status = 'waiting'
       WHERE id = ? AND status = 'booked'`,
      [id],
    );

    if (result.affectedRows === 0) {
      return res.status(400).json({ error: "Booking not found or already updated" });
    }

    const [rows] = await db.query(
      `SELECT b.id, b.farmer_id, s.centre_id, b.slot_id, b.token_number, b.booking_time, b.status
       FROM bookings b
       JOIN slots s ON b.slot_id = s.id
       WHERE b.id = ?`,
      [id],
    );

    res.json({
      message: "Marked as arrived",
      booking: rows[0],
    });
  } catch (error) {
    console.error("Arrival error:", error.message || error);
    res.status(500).json({ error: "Failed to mark arrival" });
  }
});

// CANCEL BOOKING (Farmer Ownership or Staff/Admin Protected)
app.patch("/api/bookings/:id/cancel", authenticateToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);

    await connection.beginTransaction();

    // Verify booking ownership
    const [bookings] = await connection.query(
      `SELECT b.id, b.farmer_id, f.user_id AS farmer_user_id, b.status, b.slot_id, b.token_number
       FROM bookings b
       JOIN farmers f ON b.farmer_id = f.id
       WHERE b.id = ?
       FOR UPDATE`,
      [id],
    );

    if (bookings.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Booking not found." });
    }

    const booking = bookings[0];
    if (!isStaffOrAdmin && booking.farmer_user_id !== userId) {
      await connection.rollback();
      return res
        .status(403)
        .json({ error: "Unauthorized: You can only cancel your own bookings." });
    }

    if (booking.status !== "booked") {
      await connection.rollback();
      return res.status(400).json({
        error: `Only bookings in 'booked' status can be cancelled. Current status is '${booking.status}'.`,
      });
    }

    // Update booking status
    await connection.query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [id]);

    // Restore slot capacity
    await connection.query(
      "UPDATE slots SET booked = GREATEST(0, booked - 1), status = 'available' WHERE id = ?",
      [booking.slot_id],
    );

    // Add app notification
    await connection.query(
      `INSERT INTO notifications (user_id, booking_id, type, title, message, status)
       VALUES (?, ?, 'app', ?, ?, 'pending')`,
      [
        booking.farmer_user_id,
        id,
        "Booking Cancelled",
        `Your procurement slot booking (Token ${booking.token_number}) has been cancelled.`,
      ],
    );

    await connection.commit();

    res.json({
      message: "Booking cancelled and slot released successfully.",
      booking: { ...booking, status: "cancelled" },
    });
  } catch (error) {
    await connection.rollback();
    console.error("Booking cancellation error:", error.message || error);
    res.status(500).json({ error: "Failed to cancel booking." });
  } finally {
    connection.release();
  }
});

// STAFF QUEUE STATUS UPDATE (Staff/Admin Only)
app.patch(
  "/api/bookings/:id/status",
  authenticateToken,
  authorizeRoles("staff", "admin"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const allowedStatuses = ["booked", "waiting", "serving", "completed", "cancelled"];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid booking status" });
      }

      const [result] = await db.query("UPDATE bookings SET status = ? WHERE id = ?", [status, id]);

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Booking not found" });
      }

      const [rows] = await db.query(
        `SELECT b.id, b.farmer_id, s.centre_id, b.slot_id, b.token_number, b.booking_time, b.status
       FROM bookings b
       JOIN slots s ON b.slot_id = s.id
       WHERE b.id = ?`,
        [id],
      );

      res.json(rows[0]);
    } catch (error) {
      console.error("Staff status update error:", error.message || error);
      res.status(500).json({ error: "Failed to update booking status" });
    }
  },
);

// UPDATE CENTRE CURRENT SERVING TOKEN (Staff/Admin Only)
app.patch(
  "/api/centres/:id/current-token",
  authenticateToken,
  authorizeRoles("staff", "admin"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { current_token } = req.body;

      const token = Number(current_token);
      if (!Number.isInteger(token) || token < 0) {
        return res.status(400).json({ error: "Invalid current token" });
      }

      const [result] = await db.query("UPDATE centres SET current_token = ? WHERE id = ?", [
        token,
        id,
      ]);

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Centre not found" });
      }

      // Sync with 3-day procurement cycle
      const tokenNumberStr = token > 0 ? `A-${String(token).padStart(3, "0")}` : null;
      await advanceServingToken(id, tokenNumberStr);

      res.json({
        message: "Current token updated",
        current_token: token,
      });
    } catch (error) {
      console.error("Current token update error:", error.message || error);
      res.status(500).json({ error: "Failed to update current token" });
    }
  },
);

// GET QUEUE & 3-DAY CYCLE OVERVIEW (Public / Authenticated)
app.get("/api/centres/queue-overview", async (req, res) => {
  try {
    const { centre_id } = req.query;
    const overview = await getQueueCycleOverview(centre_id ? parseInt(centre_id, 10) : null);
    res.json(overview);
  } catch (error) {
    console.error("Queue cycle overview error:", error.message || error);
    res.status(500).json({ error: "Failed to fetch queue overview" });
  }
});

// NOTIFICATIONS (IDOR & Privacy Protected)
app.get("/api/notifications/:user_id", authenticateToken, async (req, res) => {
  try {
    const { user_id } = req.params;
    const requestedUserId = parseInt(user_id, 10);
    const isOwner = req.user.id === requestedUserId;
    const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);

    if (!isOwner && !isStaffOrAdmin) {
      return res.status(403).json({ error: "Unauthorized access to notifications." });
    }

    const [rows] = await db.query(
      `SELECT id, user_id, booking_id, type, title, message, status, sent_at, created_at
       FROM notifications
       WHERE user_id = ? AND type = 'app'
       ORDER BY created_at DESC`,
      [requestedUserId],
    );

    res.json(rows);
  } catch (error) {
    console.error("Notifications error:", error.message || error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

app.patch("/api/notifications/read-all", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    await db.query(
      "UPDATE notifications SET status = 'sent', sent_at = CURRENT_TIMESTAMP WHERE user_id = ? AND type = 'app' AND status = 'pending'",
      [userId],
    );
    res.json({ message: "All notifications marked as read" });
  } catch (error) {
    console.error("Notifications mark-all error:", error);
    res.status(500).json({ error: "Failed to mark notifications as read" });
  }
});

app.patch("/api/notifications/:id/read", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);

    let sql =
      "UPDATE notifications SET status = 'sent', sent_at = CURRENT_TIMESTAMP WHERE id = ? AND type = 'app'";
    const params = [id];

    if (!isStaffOrAdmin) {
      sql += " AND user_id = ?";
      params.push(userId);
    }

    const [result] = await db.query(sql, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Notification not found or unauthorized." });
    }

    res.json({ message: "Notification marked as read" });
  } catch (error) {
    console.error("Notification update error:", error.message || error);
    res.status(500).json({ error: "Failed to update notification" });
  }
});

// =====================================================
// CENTRALIZED SANITIZED ERROR HANDLER
// Prevents secrets, tokens, and DB internal stack traces from leaking to clients
// =====================================================
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request payload too large. Maximum size is 100kb." });
  }

  if (err.message && err.message.includes("CORS")) {
    return res.status(403).json({ error: err.message });
  }

  const safeLog = {
    method: req.method,
    url: req.originalUrl,
    timestamp: new Date().toISOString(),
    error: err.name || "ServerError",
  };
  console.error("Internal Server Error:", safeLog);

  res.status(500).json({
    error: "An unexpected internal error occurred. Please contact support if the problem persists.",
  });
});

// =====================================================
// START SERVER & STARTUP INTEGRITY VERIFICATION
// =====================================================
function verifyStartupSecurityConfig() {
  const isProd = process.env.NODE_ENV === "production";
  const jwtSecret = process.env.JWT_SECRET;
  if (isProd && (!jwtSecret || jwtSecret.includes("super_secure") || jwtSecret.length < 32)) {
    console.error(
      "FATAL: Insecure JWT_SECRET detected in production environment. A strong, random key of at least 32 characters is required.",
    );
    process.exit(1);
  }
}

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  verifyStartupSecurityConfig();
  reconcileAllCentresCycles().catch((err) => console.error("Initial cycle reconcile error:", err));
  app.listen(PORT, () => {
    console.log(`🌾 AGRONEX Hybrid Procurement Backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;

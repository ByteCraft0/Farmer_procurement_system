const jwt = require("jsonwebtoken");
const db = require("../db");

const JWT_SECRET = process.env.JWT_SECRET || "agronex_production_jwt_secret_key_2026_super_secure";
const JWT_ISSUER = "agronex";
const JWT_AUDIENCE = "agronex-api";

/**
 * Authentication middleware that verifies JWT token and attaches user to req.user.
 * Enforces pinned HS256 algorithm, issuer, and audience validation to eliminate
 * algorithm confusion attacks and cross-application token reuse.
 */
async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;

  if (!token) {
    return res.status(401).json({ error: "Access token required. Please sign in." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (decoded.type && decoded.type !== "access") {
      return res.status(403).json({ error: "Invalid token type." });
    }

    // Fetch fresh user record from DB to verify user still exists and get latest role
    const [users] = await db.query(
      "SELECT id, name, phone, role, preferred_language, email FROM users WHERE id = ?",
      [decoded.id],
    );

    if (users.length === 0) {
      return res.status(401).json({ error: "User account no longer exists." });
    }

    req.user = users[0];
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Session expired. Please sign in again." });
    }
    return res.status(403).json({ error: "Invalid token." });
  }
}

/**
 * Role-Based Access Control (RBAC) middleware
 * Enforces server-side authorization checks for given roles.
 * Never rely exclusively on frontend authorization.
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Role '${req.user.role}' is not authorized to perform this action.`,
        requiredRoles: allowedRoles,
      });
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
  JWT_SECRET,
  JWT_ISSUER,
  JWT_AUDIENCE,
};

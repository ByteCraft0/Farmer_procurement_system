const express = require("express");
const db = require("../db");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");

const router = express.Router();

// Helper to generate unique codes
function generateCode(prefix) {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${timestamp}-${random}`;
}

const ALLOWED_UNITS = ["quintal", "kg", "metric_ton", "ton", "bag", "crate"];

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

function isValidPincode(pincode) {
  if (!pincode) return false;
  return PINCODE_REGEX.test(String(pincode).trim());
}

function toCanonicalKg(quantity, unit) {
  const qty = Number(quantity);
  if (isNaN(qty) || qty <= 0) return 0;
  const u = String(unit || "quintal").toLowerCase();
  if (u === "kg") return qty;
  if (u === "quintal") return qty * 100;
  if (u === "metric_ton" || u === "ton" || u === "tonne") return qty * 1000;
  if (u === "bag") return qty * 50;
  if (u === "crate") return qty * 25;
  return qty * 100;
}

/**
 * Validates price format and bounds.
 * Positive number, max 2 decimal places, max 100,000,000.
 */
function isValidPrice(val) {
  if (val === undefined || val === null || isNaN(val)) return false;
  const num = Number(val);
  if (num <= 0 || num > 100000000) return false;
  const str = String(val).trim();
  return /^\d+(\.\d{1,2})?$/.test(str);
}

/**
 * Validates quantity format and bounds.
 * Positive number, max 3 decimal places, max 100,000,000.
 */
function isValidQuantity(val) {
  if (val === undefined || val === null || isNaN(val)) return false;
  const num = Number(val);
  if (num <= 0 || num > 100000000) return false;
  const str = String(val).trim();
  return /^\d+(\.\d{1,3})?$/.test(str);
}

/**
 * Computes authoritative rounded total amount: Math.round(qty * unitPrice * 100) / 100
 */
function computeAuthoritativeTotal(qty, unitPrice) {
  return Math.round(Number(qty) * Number(unitPrice) * 100) / 100;
}

/**
 * Strict finite state machine transitions for orders:
 * placed -> confirmed -> in_transit -> delivered -> completed
 * Any non-terminal state -> cancelled
 */
const VALID_ORDER_TRANSITIONS = {
  placed: ["confirmed", "cancelled"],
  confirmed: ["in_transit", "cancelled"],
  in_transit: ["delivered", "cancelled"],
  delivered: ["completed"],
  completed: [], // terminal
  cancelled: [], // terminal
};

function canTransitionOrderStatus(currentStatus, newStatus) {
  const allowed = VALID_ORDER_TRANSITIONS[currentStatus];
  return Boolean(allowed && allowed.includes(newStatus));
}

// =====================================================
// 1. BROWSE & SEARCH CROP LISTINGS (Public / Authenticated)
// =====================================================
router.get("/listings", async (req, res) => {
  try {
    const {
      search,
      category,
      min_price,
      max_price,
      min_qty,
      state,
      district,
      pincode,
      unit,
      grade,
      sort = "newest",
      page = 1,
      limit = 12,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const offset = (pageNum - 1) * limitNum;

    let whereClause = "WHERE cl.status = 'active' AND cl.available_quantity > 0";
    const params = [];

    if (search && search.trim() !== "") {
      whereClause +=
        " AND (cl.crop_name LIKE ? OR cl.description LIKE ? OR cl.location_district LIKE ? OR cl.location_pincode LIKE ?)";
      const queryPattern = `%${search.trim()}%`;
      params.push(queryPattern, queryPattern, queryPattern, queryPattern);
    }

    if (category && category !== "all") {
      whereClause += " AND cl.category = ?";
      params.push(category);
    }

    if (min_price && !isNaN(min_price)) {
      whereClause += " AND cl.asking_price >= ?";
      params.push(parseFloat(min_price));
    }

    if (max_price && !isNaN(max_price)) {
      whereClause += " AND cl.asking_price <= ?";
      params.push(parseFloat(max_price));
    }

    if (min_qty && !isNaN(min_qty)) {
      whereClause += " AND cl.available_quantity >= ?";
      params.push(parseFloat(min_qty));
    }

    if (state && state.trim() !== "") {
      whereClause += " AND cl.location_state = ?";
      params.push(state.trim());
    }

    if (district && district.trim() !== "") {
      whereClause += " AND cl.location_district = ?";
      params.push(district.trim());
    }

    if (pincode && pincode.trim() !== "") {
      whereClause += " AND cl.location_pincode = ?";
      params.push(pincode.trim());
    }

    if (unit && unit !== "all") {
      whereClause += " AND cl.unit = ?";
      params.push(unit);
    }

    if (grade && grade !== "all") {
      whereClause += " AND cl.quality_grade = ?";
      params.push(grade);
    }

    let orderBy = "cl.created_at DESC";
    if (sort === "price_asc") orderBy = "cl.asking_price ASC";
    if (sort === "price_desc") orderBy = "cl.asking_price DESC";
    if (sort === "quantity_desc") orderBy = "cl.available_quantity DESC";

    // Count total matching listings
    const [countRows] = await db.query(
      `SELECT COUNT(*) AS total
       FROM crop_listings cl
       ${whereClause}`,
      params,
    );
    const total = countRows[0].total;

    // Fetch listings with farmer display code (protecting private contact details)
    const sql = `
      SELECT
        cl.id,
        cl.crop_name,
        cl.category,
        cl.total_quantity,
        cl.available_quantity,
        cl.reserved_quantity,
        cl.canonical_quantity_kg,
        cl.unit,
        cl.asking_price,
        cl.min_order_quantity,
        cl.harvest_date,
        cl.quality_grade,
        cl.location_district,
        cl.location_state,
        cl.location_pincode,
        cl.location_locality,
        cl.delivery_preference,
        cl.description,
        cl.image_url,
        cl.status,
        cl.created_at,
        f.farmer_id AS farmer_code,
        u.name AS farmer_name
      FROM crop_listings cl
      JOIN farmers f ON cl.farmer_id = f.id
      JOIN users u ON f.user_id = u.id
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `;

    const [rows] = await db.query(sql, [...params, limitNum, offset]);

    res.json({
      listings: rows,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Listings fetch error:", error);
    res.status(500).json({ error: "Failed to fetch crop listings." });
  }
});

// =====================================================
// 2. GET SINGLE LISTING DETAILS
// =====================================================
router.get("/listings/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT
        cl.*,
        f.farmer_id AS farmer_code,
        f.user_id AS farmer_user_id,
        u.name AS farmer_name
       FROM crop_listings cl
       JOIN farmers f ON cl.farmer_id = f.id
       JOIN users u ON f.user_id = u.id
       WHERE cl.id = ?`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Crop listing not found." });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error("Listing detail error:", error);
    res.status(500).json({ error: "Failed to fetch listing details." });
  }
});

// =====================================================
// 3. CREATE CROP LISTING (Farmer Only)
// =====================================================
router.post("/listings", authenticateToken, authorizeRoles("farmer"), async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      crop_name,
      category = "grains",
      total_quantity,
      unit = "quintal",
      asking_price,
      min_order_quantity = 1,
      harvest_date,
      quality_grade = "Grade A",
      location_district,
      location_state,
      location_pincode,
      location_locality,
      delivery_preference = "both",
      description,
      image_url,
    } = req.body;

    if (!crop_name || !total_quantity || !asking_price || !location_district || !location_state) {
      return res.status(400).json({
        error: "Crop name, quantity, asking price, district, and state are required.",
      });
    }

    const pincode = location_pincode !== undefined ? String(location_pincode).trim() : "141001";
    if (!isValidPincode(pincode)) {
      return res.status(400).json({
        error: "A valid 6-digit Indian PIN code (e.g. 141001) is mandatory for all crop listings.",
      });
    }

    if (!isValidQuantity(total_quantity)) {
      return res.status(400).json({
        error: "Total quantity must be a positive number with at most 3 decimal places.",
      });
    }

    if (!isValidPrice(asking_price)) {
      return res.status(400).json({
        error: "Asking price must be a positive number with at most 2 decimal places.",
      });
    }

    if (!ALLOWED_UNITS.includes(unit)) {
      return res.status(400).json({
        error: `Invalid measurement unit. Allowed units: ${ALLOWED_UNITS.join(", ")}`,
      });
    }

    if (min_order_quantity !== undefined && !isValidQuantity(min_order_quantity)) {
      return res.status(400).json({
        error: "Minimum order quantity must be a positive number with at most 3 decimal places.",
      });
    }

    // Get farmer profile
    const [farmers] = await db.query("SELECT id FROM farmers WHERE user_id = ?", [userId]);

    if (farmers.length === 0) {
      return res.status(404).json({ error: "Farmer profile not found." });
    }

    const farmerId = farmers[0].id;
    const qty = parseFloat(total_quantity);
    const moq = Math.min(qty, Math.max(1, parseFloat(min_order_quantity) || 1));
    const canonicalKg = toCanonicalKg(qty, unit);

    const [result] = await db.query(
      `INSERT INTO crop_listings
       (farmer_id, crop_name, category, total_quantity, available_quantity, reserved_quantity,
        canonical_quantity_kg, unit, asking_price, min_order_quantity, harvest_date, quality_grade,
        location_district, location_state, location_pincode, location_locality, delivery_preference,
        description, image_url, status)
       VALUES (?, ?, ?, ?, ?, 0.00, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        farmerId,
        crop_name.trim(),
        category,
        qty,
        qty, // available initially equals total
        canonicalKg,
        unit,
        parseFloat(asking_price),
        moq,
        harvest_date || null,
        quality_grade || "Grade A",
        location_district.trim(),
        location_state.trim(),
        pincode,
        location_locality ? String(location_locality).trim() : null,
        delivery_preference || "both",
        description || null,
        image_url || null,
      ],
    );

    res.status(201).json({
      message: "Crop listing published successfully.",
      listing_id: result.insertId,
    });
  } catch (error) {
    console.error("Create listing error:", error);
    res.status(500).json({ error: "Failed to publish crop listing." });
  }
});

// =====================================================
// 4. GET MY LISTINGS (Farmer Only)
// =====================================================
router.get("/my-listings", authenticateToken, authorizeRoles("farmer"), async (req, res) => {
  try {
    const userId = req.user.id;

    const [farmers] = await db.query("SELECT id FROM farmers WHERE user_id = ?", [userId]);

    if (farmers.length === 0) {
      return res.status(404).json({ error: "Farmer profile not found." });
    }

    const farmerId = farmers[0].id;

    const [listings] = await db.query(
      `SELECT cl.*,
              (SELECT COUNT(*) FROM purchase_requests pr WHERE pr.listing_id = cl.id AND pr.status = 'pending') AS pending_requests_count,
              (SELECT COUNT(*) FROM orders o WHERE o.listing_id = cl.id) AS total_orders_count
       FROM crop_listings cl
       WHERE cl.farmer_id = ?
       ORDER BY cl.created_at DESC`,
      [farmerId],
    );

    res.json(listings);
  } catch (error) {
    console.error("My listings error:", error);
    res.status(500).json({ error: "Failed to fetch farmer listings." });
  }
});

// =====================================================
// 5. UPDATE / DEACTIVATE LISTING (Farmer Only)
// =====================================================
router.patch("/listings/:id", authenticateToken, authorizeRoles("farmer"), async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const {
      asking_price,
      min_order_quantity,
      description,
      status,
      delivery_preference,
      location_pincode,
      location_locality,
    } = req.body;

    const [farmers] = await db.query("SELECT id FROM farmers WHERE user_id = ?", [userId]);

    if (farmers.length === 0) {
      return res.status(403).json({ error: "Not authorized as farmer." });
    }

    const farmerId = farmers[0].id;

    const [listings] = await db.query(
      "SELECT id, farmer_id, available_quantity, reserved_quantity FROM crop_listings WHERE id = ?",
      [id],
    );

    if (listings.length === 0) {
      return res.status(404).json({ error: "Listing not found." });
    }

    if (listings[0].farmer_id !== farmerId) {
      return res.status(403).json({ error: "You can only update your own listings." });
    }

    const updates = [];
    const params = [];

    if (asking_price && !isNaN(asking_price)) {
      updates.push("asking_price = ?");
      params.push(parseFloat(asking_price));
    }
    if (min_order_quantity && !isNaN(min_order_quantity)) {
      updates.push("min_order_quantity = ?");
      params.push(parseFloat(min_order_quantity));
    }
    if (description !== undefined) {
      updates.push("description = ?");
      params.push(description);
    }
    if (delivery_preference) {
      updates.push("delivery_preference = ?");
      params.push(delivery_preference);
    }
    if (location_pincode !== undefined) {
      if (!isValidPincode(location_pincode)) {
        return res.status(400).json({ error: "Invalid 6-digit Indian PIN code." });
      }
      updates.push("location_pincode = ?");
      params.push(String(location_pincode).trim());
    }
    if (location_locality !== undefined) {
      updates.push("location_locality = ?");
      params.push(location_locality ? String(location_locality).trim() : null);
    }
    if (status && ["active", "inactive"].includes(status)) {
      updates.push("status = ?");
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields provided to update." });
    }

    params.push(id);
    await db.query(`UPDATE crop_listings SET ${updates.join(", ")} WHERE id = ?`, params);

    res.json({ message: "Listing updated successfully." });
  } catch (error) {
    console.error("Update listing error:", error);
    res.status(500).json({ error: "Failed to update listing." });
  }
});

// =====================================================
// 6. SUBMIT PURCHASE REQUEST (Buyers Only)
// =====================================================
router.post(
  "/requests",
  authenticateToken,
  authorizeRoles("individual_buyer", "enterprise_buyer"),
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const buyerId = req.user.id;
      const {
        listing_id,
        quantity,
        offered_price,
        delivery_mode = "pickup",
        delivery_address,
        buyer_notes,
      } = req.body;

      if (!listing_id) {
        return res.status(400).json({ error: "Listing ID is required." });
      }

      if (!isValidQuantity(quantity)) {
        return res.status(400).json({
          error: "Quantity must be a positive number with at most 3 decimal places.",
        });
      }

      if (!isValidPrice(offered_price)) {
        return res.status(400).json({
          error: "Offered price must be a positive number with at most 2 decimal places.",
        });
      }

      const reqQty = parseFloat(quantity);
      const price = parseFloat(offered_price);

      await connection.beginTransaction();

      // Prevent duplicate pending requests for the same buyer and listing
      const [existingActiveRequests] = await connection.query(
        `SELECT id FROM purchase_requests
         WHERE buyer_id = ? AND listing_id = ? AND status IN ('pending', 'farmer_countered', 'buyer_countered')`,
        [buyerId, listing_id],
      );

      if (existingActiveRequests.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          error:
            "An active purchase request is already pending for this listing. Please continue negotiation on your existing request.",
        });
      }

      // Lock listing row to inspect available stock
      const [listings] = await connection.query(
        `SELECT cl.*, f.user_id AS farmer_user_id
       FROM crop_listings cl
       JOIN farmers f ON cl.farmer_id = f.id
       WHERE cl.id = ? AND cl.status = 'active'
       FOR UPDATE`,
        [listing_id],
      );

      if (listings.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Listing not found or no longer active." });
      }

      const listing = listings[0];

      if (reqQty < parseFloat(listing.min_order_quantity)) {
        await connection.rollback();
        return res.status(400).json({
          error: `Requested quantity (${reqQty} ${listing.unit}) is below the minimum order quantity of ${listing.min_order_quantity} ${listing.unit}.`,
        });
      }

      if (reqQty > parseFloat(listing.available_quantity)) {
        await connection.rollback();
        return res.status(400).json({
          error: `Requested quantity exceeds available stock (${listing.available_quantity} ${listing.unit}).`,
        });
      }

      const requestNumber = generateCode("REQ");
      // Authoritative calculation of financial total (ignoring any client-supplied totals)
      const totalAmount = computeAuthoritativeTotal(reqQty, price);

      const [reqResult] = await connection.query(
        `INSERT INTO purchase_requests
       (request_number, listing_id, buyer_id, farmer_id, quantity, unit, offered_price, total_amount,
        delivery_mode, delivery_address, buyer_notes, status, last_counter_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'buyer')`,
        [
          requestNumber,
          listing.id,
          buyerId,
          listing.farmer_id,
          reqQty,
          listing.unit,
          price,
          totalAmount,
          delivery_mode,
          delivery_address || null,
          buyer_notes || null,
        ],
      );

      const requestId = reqResult.insertId;

      // Record initial step in negotiation history
      await connection.query(
        `INSERT INTO negotiation_history
       (request_id, actor_id, actor_role, proposed_price, proposed_quantity, notes, action)
       VALUES (?, ?, 'buyer', ?, ?, ?, 'submitted')`,
        [requestId, buyerId, price, reqQty, buyer_notes || "Initial purchase request submitted."],
      );

      // Create notification for farmer
      await connection.query(
        `INSERT INTO notifications (user_id, type, title, message, status)
       VALUES (?, 'app', 'New Purchase Request Received', ?, 'pending')`,
        [
          listing.farmer_user_id,
          `New purchase request for ${reqQty} ${listing.unit} of ${listing.crop_name} at ₹${price}/${listing.unit} from ${req.user.name}.`,
        ],
      );

      await connection.commit();

      res.status(201).json({
        message: "Purchase request submitted to farmer successfully.",
        request_id: requestId,
        request_number: requestNumber,
      });
    } catch (error) {
      await connection.rollback();
      console.error("Submit request error:", error);
      res.status(500).json({ error: "Failed to submit purchase request." });
    } finally {
      connection.release();
    }
  },
);

// =====================================================
// 7. GET PURCHASE REQUESTS (Role-Aware)
// =====================================================
router.get("/requests", authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    let sql = "";
    const params = [];

    if (user.role === "farmer") {
      const [farmers] = await db.query("SELECT id FROM farmers WHERE user_id = ?", [user.id]);
      if (farmers.length === 0) return res.json([]);
      const farmerId = farmers[0].id;

      sql = `
        SELECT
          pr.*,
          cl.crop_name,
          cl.quality_grade,
          cl.available_quantity AS listing_available_qty,
          cl.asking_price AS listing_asking_price,
          u.name AS buyer_name,
          u.phone AS buyer_phone,
          u.role AS buyer_role
        FROM purchase_requests pr
        JOIN crop_listings cl ON pr.listing_id = cl.id
        JOIN users u ON pr.buyer_id = u.id
        WHERE pr.farmer_id = ?
        ORDER BY pr.created_at DESC
      `;
      params.push(farmerId);
    } else {
      // Buyer view
      sql = `
        SELECT
          pr.*,
          cl.crop_name,
          cl.quality_grade,
          cl.location_district,
          cl.location_state,
          f.farmer_id AS farmer_code,
          u.name AS farmer_name
        FROM purchase_requests pr
        JOIN crop_listings cl ON pr.listing_id = cl.id
        JOIN farmers f ON pr.farmer_id = f.id
        JOIN users u ON f.user_id = u.id
        WHERE pr.buyer_id = ?
        ORDER BY pr.created_at DESC
      `;
      params.push(user.id);
    }

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error("Fetch requests error:", error);
    res.status(500).json({ error: "Failed to fetch purchase requests." });
  }
});

// =====================================================
// 8. GET REQUEST DETAILS & NEGOTIATION HISTORY
// =====================================================
router.get("/requests/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const [requests] = await db.query(
      `SELECT pr.*,
              cl.crop_name, cl.category, cl.unit, cl.asking_price AS original_asking_price,
              cl.available_quantity AS current_available_qty,
              buyer.name AS buyer_name, buyer.phone AS buyer_phone,
              farmer_u.name AS farmer_name, f.farmer_id AS farmer_code
       FROM purchase_requests pr
       JOIN crop_listings cl ON pr.listing_id = cl.id
       JOIN users buyer ON pr.buyer_id = buyer.id
       JOIN farmers f ON pr.farmer_id = f.id
       JOIN users farmer_u ON f.user_id = farmer_u.id
       WHERE pr.id = ?`,
      [id],
    );

    if (requests.length === 0) {
      return res.status(404).json({ error: "Purchase request not found." });
    }

    const request = requests[0];

    // Authorization check
    if (
      request.buyer_id !== userId &&
      request.farmer_id !== req.user.farmer_record_id &&
      req.user.role !== "admin"
    ) {
      // Check farmer user id
      const [farmers] = await db.query("SELECT user_id FROM farmers WHERE id = ?", [
        request.farmer_id,
      ]);
      if (farmers.length === 0 || farmers[0].user_id !== userId) {
        return res.status(403).json({ error: "Unauthorized access to request." });
      }
    }

    const [history] = await db.query(
      `SELECT nh.*, u.name AS actor_name
       FROM negotiation_history nh
       JOIN users u ON nh.actor_id = u.id
       WHERE nh.request_id = ?
       ORDER BY nh.created_at ASC`,
      [id],
    );

    res.json({
      request,
      history,
    });
  } catch (error) {
    console.error("Request details error:", error);
    res.status(500).json({ error: "Failed to fetch request details." });
  }
});

// =====================================================
// 9. SUBMIT COUNTEROFFER
// =====================================================
router.post("/requests/:id/counter", authenticateToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { counter_price, counter_quantity, notes } = req.body;

    if (!isValidPrice(counter_price)) {
      return res.status(400).json({
        error: "Counter price must be a positive number with at most 2 decimal places.",
      });
    }

    if (!isValidQuantity(counter_quantity)) {
      return res.status(400).json({
        error: "Counter quantity must be a positive number with at most 3 decimal places.",
      });
    }

    const cPrice = parseFloat(counter_price);
    const cQty = parseFloat(counter_quantity);

    await connection.beginTransaction();

    const [requests] = await connection.query(
      `SELECT pr.*, f.user_id AS farmer_user_id
       FROM purchase_requests pr
       JOIN farmers f ON pr.farmer_id = f.id
       WHERE pr.id = ?
       FOR UPDATE`,
      [id],
    );

    if (requests.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Request not found." });
    }

    const request = requests[0];

    if (["accepted", "rejected", "cancelled", "order_created"].includes(request.status)) {
      await connection.rollback();
      return res.status(400).json({
        error: `Cannot counteroffer a request that is already ${request.status}.`,
      });
    }

    const isFarmer = request.farmer_user_id === userId;
    const isBuyer = request.buyer_id === userId;

    if (!isFarmer && !isBuyer) {
      await connection.rollback();
      return res.status(403).json({ error: "Unauthorized." });
    }

    const actorRole = isFarmer ? "farmer" : "buyer";
    const nextStatus = isFarmer ? "farmer_countered" : "buyer_countered";
    const recipientUserId = isFarmer ? request.buyer_id : request.farmer_user_id;

    await connection.query(
      `UPDATE purchase_requests
       SET status = ?,
           last_counter_by = ?,
           counter_price = ?,
           counter_quantity = ?,
           counter_notes = ?
       WHERE id = ?`,
      [nextStatus, actorRole, cPrice, cQty, notes || null, id],
    );

    // Record in history
    await connection.query(
      `INSERT INTO negotiation_history
       (request_id, actor_id, actor_role, proposed_price, proposed_quantity, notes, action)
       VALUES (?, ?, ?, ?, ?, ?, 'countered')`,
      [
        id,
        userId,
        actorRole,
        cPrice,
        cQty,
        notes || `Counteroffer submitted: ₹${cPrice} for ${cQty} units.`,
      ],
    );

    // Notify recipient
    await connection.query(
      `INSERT INTO notifications (user_id, type, title, message, status)
       VALUES (?, 'app', 'Counteroffer Received', ?, 'pending')`,
      [
        recipientUserId,
        `Counteroffer received on ${request.request_number}: ₹${cPrice} for ${cQty} units.`,
      ],
    );

    await connection.commit();

    res.json({ message: "Counteroffer submitted successfully." });
  } catch (error) {
    await connection.rollback();
    console.error("Counteroffer error:", error);
    res.status(500).json({ error: "Failed to submit counteroffer." });
  } finally {
    connection.release();
  }
});

// =====================================================
// 10. ACCEPT OFFER -> ATOMIC ORDER CREATION & INVENTORY LOCK
// =====================================================
router.post("/requests/:id/accept", authenticateToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const userId = req.user.id;

    await connection.beginTransaction();

    const [requests] = await connection.query(
      `SELECT pr.*, f.user_id AS farmer_user_id
       FROM purchase_requests pr
       JOIN farmers f ON pr.farmer_id = f.id
       WHERE pr.id = ?
       FOR UPDATE`,
      [id],
    );

    if (requests.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Request not found." });
    }

    const request = requests[0];

    if (["accepted", "rejected", "cancelled", "order_created"].includes(request.status)) {
      await connection.rollback();
      return res.status(400).json({
        error: `Request has already been ${request.status}.`,
      });
    }

    const isFarmer = request.farmer_user_id === userId;
    const isBuyer = request.buyer_id === userId;

    if (!isFarmer && !isBuyer) {
      await connection.rollback();
      return res.status(403).json({ error: "Unauthorized." });
    }

    // NEGOTIATION INTEGRITY: An actor cannot unilaterally accept their own counteroffer
    if (request.last_counter_by === "farmer" && isFarmer) {
      await connection.rollback();
      return res.status(400).json({
        error: "You cannot accept your own counteroffer. Awaiting buyer confirmation.",
      });
    }
    if (request.last_counter_by === "buyer" && isBuyer) {
      await connection.rollback();
      return res.status(400).json({
        error: "You cannot accept your own proposal. Awaiting farmer confirmation.",
      });
    }

    // Determine final agreed quantity and price
    const finalQty = request.counter_quantity
      ? parseFloat(request.counter_quantity)
      : parseFloat(request.quantity);
    const finalPrice = request.counter_price
      ? parseFloat(request.counter_price)
      : parseFloat(request.offered_price);
    // Authoritative total price calculation with proper 2-decimal financial precision
    const totalPrice = computeAuthoritativeTotal(finalQty, finalPrice);

    // Row-level lock on listing to verify available quantity
    const [listings] = await connection.query(
      `SELECT id, crop_name, available_quantity, reserved_quantity, unit, status
       FROM crop_listings
       WHERE id = ?
       FOR UPDATE`,
      [request.listing_id],
    );

    if (listings.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Associated crop listing not found." });
    }

    const listing = listings[0];
    const currentAvailable = parseFloat(listing.available_quantity);
    const currentReserved = parseFloat(listing.reserved_quantity);

    if (currentAvailable < finalQty) {
      await connection.rollback();
      return res.status(409).json({
        error: `Insufficient inventory remaining. Available: ${currentAvailable} ${listing.unit}, required: ${finalQty} ${listing.unit}.`,
      });
    }

    // ATOMIC INVENTORY DEDUCTION & RESERVATION
    const newAvailable = currentAvailable - finalQty;
    const newReserved = currentReserved + finalQty;
    const newListingStatus = newAvailable <= 0 ? "reserved" : "active";

    await connection.query(
      `UPDATE crop_listings
       SET available_quantity = ?,
           reserved_quantity = ?,
           status = ?
       WHERE id = ?`,
      [newAvailable, newReserved, newListingStatus, listing.id],
    );

    // Generate Order
    const orderNumber = generateCode("ORD");
    const [orderResult] = await connection.query(
      `INSERT INTO orders
       (order_number, request_id, listing_id, buyer_id, farmer_id, crop_name,
        quantity, unit, unit_price, total_price, delivery_mode, delivery_address,
        order_status, payment_status, payment_verification_method, confirmed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 'pending', 'unverified', CURRENT_TIMESTAMP)`,
      [
        orderNumber,
        request.id,
        listing.id,
        request.buyer_id,
        request.farmer_id,
        listing.crop_name,
        finalQty,
        listing.unit,
        finalPrice,
        totalPrice,
        request.delivery_mode,
        request.delivery_address || null,
      ],
    );

    // Update purchase request status
    await connection.query(
      `UPDATE purchase_requests
       SET status = 'order_created'
       WHERE id = ?`,
      [id],
    );

    // Record acceptance in negotiation history
    await connection.query(
      `INSERT INTO negotiation_history
       (request_id, actor_id, actor_role, proposed_price, proposed_quantity, notes, action)
       VALUES (?, ?, ?, ?, ?, 'Offer accepted. Order created with reserved inventory.', 'accepted')`,
      [id, userId, isFarmer ? "farmer" : "buyer", finalPrice, finalQty],
    );

    // Establish direct conversation thread between buyer and farmer if not existing
    const p1 = Math.min(request.buyer_id, request.farmer_user_id);
    const p2 = Math.max(request.buyer_id, request.farmer_user_id);
    await connection.query(
      `INSERT INTO conversations (participant_one, participant_two, context_type, context_id)
       VALUES (?, ?, 'order', ?)
       ON DUPLICATE KEY UPDATE last_message_at = CURRENT_TIMESTAMP`,
      [p1, p2, orderResult.insertId],
    );

    // Notifications for both
    await connection.query(
      `INSERT INTO notifications (user_id, type, title, message, status)
       VALUES (?, 'app', 'Order Confirmed!', ?, 'pending'),
              (?, 'app', 'Order Confirmed!', ?, 'pending')`,
      [
        request.buyer_id,
        `Order ${orderNumber} for ${finalQty} ${listing.unit} of ${listing.crop_name} (₹${totalPrice}) has been confirmed!`,
        request.farmer_user_id,
        `Order ${orderNumber} confirmed! ${finalQty} ${listing.unit} of ${listing.crop_name} reserved for buyer.`,
      ],
    );

    await connection.commit();

    res.json({
      message: "Offer accepted successfully. Order generated and inventory reserved.",
      order_id: orderResult.insertId,
      order_number: orderNumber,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Accept offer error:", error);
    res.status(500).json({ error: "Failed to accept offer." });
  } finally {
    connection.release();
  }
});

// =====================================================
// 11. REJECT OFFER
// =====================================================
router.post("/requests/:id/reject", authenticateToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { reason } = req.body;

    await connection.beginTransaction();

    const [requests] = await connection.query(
      `SELECT pr.*, f.user_id AS farmer_user_id
       FROM purchase_requests pr
       JOIN farmers f ON pr.farmer_id = f.id
       WHERE pr.id = ?
       FOR UPDATE`,
      [id],
    );

    if (requests.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Request not found." });
    }

    const request = requests[0];
    const isFarmer = request.farmer_user_id === userId;
    const isBuyer = request.buyer_id === userId;

    if (!isFarmer && !isBuyer) {
      await connection.rollback();
      return res.status(403).json({ error: "Unauthorized." });
    }

    // NEGOTIATION INTEGRITY: An actor cannot unilaterally accept their own counteroffer
    if (request.last_counter_by === "farmer" && isFarmer) {
      await connection.rollback();
      return res.status(400).json({
        error: "You cannot accept your own counteroffer. Awaiting buyer confirmation.",
      });
    }
    if (request.last_counter_by === "buyer" && isBuyer) {
      await connection.rollback();
      return res.status(400).json({
        error: "You cannot accept your own proposal. Awaiting farmer confirmation.",
      });
    }

    await connection.query(`UPDATE purchase_requests SET status = 'rejected' WHERE id = ?`, [id]);

    await connection.query(
      `INSERT INTO negotiation_history
       (request_id, actor_id, actor_role, proposed_price, proposed_quantity, notes, action)
       VALUES (?, ?, ?, ?, ?, ?, 'rejected')`,
      [
        id,
        userId,
        isFarmer ? "farmer" : "buyer",
        request.offered_price,
        request.quantity,
        reason || "Offer declined.",
      ],
    );

    await connection.commit();
    res.json({ message: "Purchase request declined." });
  } catch (error) {
    await connection.rollback();
    console.error("Reject request error:", error);
    res.status(500).json({ error: "Failed to reject request." });
  } finally {
    connection.release();
  }
});

// =====================================================
// 12. GET ORDERS (Role-Aware)
// =====================================================
router.get("/orders", authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    let sql = "";
    const params = [];

    if (user.role === "farmer") {
      const [farmers] = await db.query("SELECT id FROM farmers WHERE user_id = ?", [user.id]);
      if (farmers.length === 0) return res.json([]);
      const farmerId = farmers[0].id;

      sql = `
        SELECT o.*,
               u.name AS buyer_name,
               u.phone AS buyer_phone,
               u.role AS buyer_role
        FROM orders o
        JOIN users u ON o.buyer_id = u.id
        WHERE o.farmer_id = ?
        ORDER BY o.created_at DESC
      `;
      params.push(farmerId);
    } else if (user.role === "individual_buyer" || user.role === "enterprise_buyer") {
      sql = `
        SELECT o.*,
               f.farmer_id AS farmer_code,
               u.name AS farmer_name,
               u.phone AS farmer_phone
        FROM orders o
        JOIN farmers f ON o.farmer_id = f.id
        JOIN users u ON f.user_id = u.id
        WHERE o.buyer_id = ?
        ORDER BY o.created_at DESC
      `;
      params.push(user.id);
    } else {
      // Staff / Admin: all orders
      sql = `
        SELECT o.*,
               buyer.name AS buyer_name,
               buyer.role AS buyer_role,
               farmer_u.name AS farmer_name,
               f.farmer_id AS farmer_code
        FROM orders o
        JOIN users buyer ON o.buyer_id = buyer.id
        JOIN farmers f ON o.farmer_id = f.id
        JOIN users farmer_u ON f.user_id = farmer_u.id
        ORDER BY o.created_at DESC
      `;
    }

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error("Orders fetch error:", error);
    res.status(500).json({ error: "Failed to fetch orders." });
  }
});

// =====================================================
// 13. UPDATE ORDER STATUS & INVENTORY RECONCILIATION
// =====================================================
router.patch("/orders/:id/status", authenticateToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const userId = req.user.id;

    const allowedStatuses = [
      "placed",
      "confirmed",
      "in_transit",
      "delivered",
      "completed",
      "cancelled",
    ];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: "Invalid order status." });
    }

    await connection.beginTransaction();

    const [orders] = await connection.query(
      `SELECT o.*, f.user_id AS farmer_user_id
       FROM orders o
       JOIN farmers f ON o.farmer_id = f.id
       WHERE o.id = ?
       FOR UPDATE`,
      [id],
    );

    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Order not found." });
    }

    const order = orders[0];
    const isFarmer = order.farmer_user_id === userId;
    const isBuyer = order.buyer_id === userId;
    const isAdmin = ["admin", "staff"].includes(req.user.role);

    if (!isFarmer && !isBuyer && !isAdmin) {
      await connection.rollback();
      return res.status(403).json({ error: "Unauthorized to update this order." });
    }

    // STRICT FINITE STATE MACHINE: Check if transition is allowed
    if (!canTransitionOrderStatus(order.order_status, status)) {
      await connection.rollback();
      return res.status(400).json({
        error: `Invalid order status transition from '${order.order_status}' to '${status}'.`,
      });
    }

    // Cancellation: restore reserved quantity back to available quantity
    if (status === "cancelled" && order.order_status !== "cancelled") {
      const orderQty = parseFloat(order.quantity);

      const [listings] = await connection.query(
        "SELECT id, available_quantity, reserved_quantity FROM crop_listings WHERE id = ? FOR UPDATE",
        [order.listing_id],
      );

      if (listings.length > 0) {
        const l = listings[0];
        const newAvail = parseFloat(l.available_quantity) + orderQty;
        const newRes = Math.max(0, parseFloat(l.reserved_quantity) - orderQty);

        await connection.query(
          `UPDATE crop_listings
           SET available_quantity = ?,
               reserved_quantity = ?,
               status = 'active'
           WHERE id = ?`,
          [newAvail, newRes, l.id],
        );
      }
    }

    // Completion: finalize inventory from reserved
    if (status === "completed" && order.order_status !== "completed") {
      const orderQty = parseFloat(order.quantity);
      const [listings] = await connection.query(
        "SELECT id, reserved_quantity FROM crop_listings WHERE id = ? FOR UPDATE",
        [order.listing_id],
      );
      if (listings.length > 0) {
        const l = listings[0];
        const newRes = Math.max(0, parseFloat(l.reserved_quantity) - orderQty);
        await connection.query("UPDATE crop_listings SET reserved_quantity = ? WHERE id = ?", [
          newRes,
          l.id,
        ]);
      }
    }

    const completedAt = status === "completed" ? "CURRENT_TIMESTAMP" : null;

    await connection.query(
      `UPDATE orders
       SET order_status = ?,
           notes = COALESCE(?, notes),
           completed_at = ${completedAt ? "CURRENT_TIMESTAMP" : "completed_at"}
       WHERE id = ?`,
      [status, notes || null, id],
    );

    await connection.commit();

    res.json({ message: `Order status updated to '${status}'.` });
  } catch (error) {
    await connection.rollback();
    console.error("Order status update error:", error);
    res.status(500).json({ error: "Failed to update order status." });
  } finally {
    connection.release();
  }
});

// =====================================================
// 14. UPDATE ORDER PAYMENT STATUS (Seller Farmer / Admin Only)
// =====================================================
router.patch("/orders/:id/payment-status", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_status } = req.body;
    const userId = req.user.id;
    const isAdminOrStaff = ["staff", "admin"].includes(req.user.role);

    const allowed = ["pending", "partial", "paid_at_counter", "bank_transfer_pending", "settled"];
    if (!allowed.includes(payment_status)) {
      return res.status(400).json({ error: "Invalid payment status." });
    }

    // Verify order exists and caller is authorized seller or admin
    const [orders] = await db.query(
      `SELECT o.id, o.farmer_id, f.user_id AS farmer_user_id
       FROM orders o
       JOIN farmers f ON o.farmer_id = f.id
       WHERE o.id = ?`,
      [id],
    );

    if (orders.length === 0) {
      return res.status(404).json({ error: "Order not found." });
    }

    const order = orders[0];
    if (!isAdminOrStaff && order.farmer_user_id !== userId) {
      return res.status(403).json({
        error:
          "Unauthorized: Only the selling farmer or administrators can confirm or update payment status.",
      });
    }

    // Payment verification method: distinguish manual confirmation from independently verified electronic payments
    const verificationMethod = isAdminOrStaff
      ? "manual_admin_confirmation"
      : "manual_seller_confirmation";
    const refClean = req.body.payment_reference
      ? String(req.body.payment_reference).trim().slice(0, 100)
      : null;

    await db.query(
      `UPDATE orders
       SET payment_status = ?,
           payment_verification_method = ?,
           payment_confirmed_at = CURRENT_TIMESTAMP,
           payment_confirmed_by = ?,
           payment_reference = ?
       WHERE id = ?`,
      [payment_status, verificationMethod, userId, refClean, id],
    );

    res.json({
      message: "Payment status updated successfully.",
      payment_status,
      payment_verification_method: verificationMethod,
      payment_confirmed_by: userId,
    });
  } catch (error) {
    console.error("Payment status update error:", error.message || error);
    res.status(500).json({ error: "Failed to update payment status." });
  }
});

module.exports = router;

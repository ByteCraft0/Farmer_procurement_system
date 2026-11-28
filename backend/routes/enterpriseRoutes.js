const express = require("express");
const db = require("../db");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");

const router = express.Router();

const ALLOWED_UNITS = ["quintal", "kg", "metric_ton", "ton", "bag", "crate"];

function isValidPrice(val) {
  if (val === undefined || val === null || isNaN(val)) return false;
  const num = Number(val);
  if (num <= 0 || num > 100000000) return false;
  const str = String(val).trim();
  return /^\d+(\.\d{1,2})?$/.test(str);
}

function isValidQuantity(val) {
  if (val === undefined || val === null || isNaN(val)) return false;
  const num = Number(val);
  if (num <= 0 || num > 100000000) return false;
  const str = String(val).trim();
  return /^\d+(\.\d{1,3})?$/.test(str);
}

// =====================================================
// 1. PUBLISH BULK CROP REQUIREMENT (Enterprise Buyer Only)
// =====================================================
router.post(
  "/requirements",
  authenticateToken,
  authorizeRoles("enterprise_buyer"),
  async (req, res) => {
    try {
      const userId = req.user.id;
      const {
        crop_name,
        category = "grains",
        required_quantity,
        unit = "quintal",
        target_price,
        quality_specifications,
        delivery_location,
        delivery_deadline,
      } = req.body;

      if (!crop_name || !required_quantity || !delivery_location) {
        return res.status(400).json({
          error: "Crop name, required quantity, and delivery location are required.",
        });
      }

      if (!isValidQuantity(required_quantity)) {
        return res.status(400).json({
          error: "Required quantity must be a positive number with at most 3 decimal places.",
        });
      }

      if (!ALLOWED_UNITS.includes(unit)) {
        return res.status(400).json({
          error: `Invalid measurement unit. Allowed units: ${ALLOWED_UNITS.join(", ")}`,
        });
      }

      if (target_price !== undefined && target_price !== null && !isValidPrice(target_price)) {
        return res.status(400).json({
          error: "Target price must be a positive number with at most 2 decimal places.",
        });
      }

      const qty = parseFloat(required_quantity);

      const [result] = await db.query(
        `INSERT INTO enterprise_requirements
       (enterprise_id, crop_name, category, required_quantity, unit, target_price,
        quality_specifications, delivery_location, delivery_deadline, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
        [
          userId,
          crop_name.trim(),
          category,
          qty,
          unit,
          target_price ? parseFloat(target_price) : null,
          quality_specifications || null,
          delivery_location.trim(),
          delivery_deadline || null,
        ],
      );

      res.status(201).json({
        message: "Bulk crop requirement published successfully.",
        requirement_id: result.insertId,
      });
    } catch (error) {
      console.error("Publish requirement error:", error);
      res.status(500).json({ error: "Failed to publish requirement." });
    }
  },
);

// =====================================================
// 2. GET ALL OPEN REQUIREMENTS (Public / Farmers)
// =====================================================
router.get("/requirements", async (req, res) => {
  try {
    const { category, search, status = "open" } = req.query;

    let where = "WHERE 1 = 1";
    const params = [];

    if (status && status !== "all") {
      where += " AND er.status = ?";
      params.push(status);
    }

    if (category && category !== "all") {
      where += " AND er.category = ?";
      params.push(category);
    }

    if (search && search.trim() !== "") {
      where += " AND (er.crop_name LIKE ? OR er.delivery_location LIKE ?)";
      params.push(`%${search.trim()}%`, `%${search.trim()}%`);
    }

    const sql = `
      SELECT er.*,
             ep.company_name,
             ep.business_type,
             ep.city AS enterprise_city,
             ep.state AS enterprise_state,
             (SELECT COUNT(*) FROM enterprise_quotations eq WHERE eq.requirement_id = er.id) AS quotes_count
      FROM enterprise_requirements er
      JOIN enterprise_profiles ep ON er.enterprise_id = ep.user_id
      ${where}
      ORDER BY er.created_at DESC
    `;

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error("Fetch requirements error:", error);
    res.status(500).json({ error: "Failed to fetch enterprise requirements." });
  }
});

// =====================================================
// 3. GET MY REQUIREMENTS (Enterprise Buyer Only)
// =====================================================
router.get(
  "/my-requirements",
  authenticateToken,
  authorizeRoles("enterprise_buyer"),
  async (req, res) => {
    try {
      const userId = req.user.id;

      const [requirements] = await db.query(
        `SELECT er.*,
              (SELECT COUNT(*) FROM enterprise_quotations eq WHERE eq.requirement_id = er.id) AS quotes_count
       FROM enterprise_requirements er
       WHERE er.enterprise_id = ?
       ORDER BY er.created_at DESC`,
        [userId],
      );

      res.json(requirements);
    } catch (error) {
      console.error("My requirements error:", error);
      res.status(500).json({ error: "Failed to fetch your requirements." });
    }
  },
);

// =====================================================
// 4. GET QUOTATIONS FOR A REQUIREMENT (Enterprise Buyer)
// =====================================================
router.get(
  "/requirements/:id/quotations",
  authenticateToken,
  authorizeRoles("enterprise_buyer"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Verify ownership
      const [reqs] = await db.query(
        "SELECT id FROM enterprise_requirements WHERE id = ? AND enterprise_id = ?",
        [id, userId],
      );

      if (reqs.length === 0) {
        return res.status(403).json({ error: "Requirement not found or unauthorized." });
      }

      const [quotations] = await db.query(
        `SELECT eq.*,
              f.farmer_id AS farmer_code,
              f.village,
              u.name AS farmer_name,
              u.phone AS farmer_phone
       FROM enterprise_quotations eq
       JOIN farmers f ON eq.farmer_id = f.id
       JOIN users u ON f.user_id = u.id
       WHERE eq.requirement_id = ?
       ORDER BY eq.offered_price ASC`,
        [id],
      );

      res.json(quotations);
    } catch (error) {
      console.error("Quotations fetch error:", error);
      res.status(500).json({ error: "Failed to fetch quotations." });
    }
  },
);

// =====================================================
// 5. SUBMIT QUOTATION (Farmer Only)
// =====================================================
router.post(
  "/requirements/:id/quote",
  authenticateToken,
  authorizeRoles("farmer"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { offered_quantity, offered_price, available_date, notes } = req.body;

      if (!isValidQuantity(offered_quantity)) {
        return res.status(400).json({
          error: "Offered quantity must be a positive number with at most 3 decimal places.",
        });
      }

      if (!isValidPrice(offered_price)) {
        return res.status(400).json({
          error: "Offered price must be a positive number with at most 2 decimal places.",
        });
      }

      const qty = parseFloat(offered_quantity);
      const price = parseFloat(offered_price);

      const [farmers] = await db.query("SELECT id FROM farmers WHERE user_id = ?", [userId]);

      if (farmers.length === 0) {
        return res.status(404).json({ error: "Farmer profile not found." });
      }

      const farmerId = farmers[0].id;

      // Verify requirement is still open
      const [reqs] = await db.query(
        "SELECT id, enterprise_id, crop_name FROM enterprise_requirements WHERE id = ? AND status = 'open'",
        [id],
      );

      if (reqs.length === 0) {
        return res.status(400).json({ error: "Requirement is no longer accepting quotations." });
      }

      const [result] = await db.query(
        `INSERT INTO enterprise_quotations
       (requirement_id, farmer_id, offered_quantity, offered_price, available_date, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'submitted')`,
        [id, farmerId, qty, price, available_date || null, notes || null],
      );

      // Notify enterprise buyer
      await db.query(
        `INSERT INTO notifications (user_id, type, title, message, status)
       VALUES (?, 'app', 'New Quotation Received', ?, 'pending')`,
        [
          reqs[0].enterprise_id,
          `Farmer submitted a quotation for ${reqs[0].crop_name}: ${qty} units at ₹${price}/unit.`,
        ],
      );

      res.status(201).json({
        message: "Quotation submitted successfully.",
        quotation_id: result.insertId,
      });
    } catch (error) {
      console.error("Submit quote error:", error);
      res.status(500).json({ error: "Failed to submit quotation." });
    }
  },
);

// =====================================================
// 5B. UPDATE QUOTATION STATUS (Enterprise Buyer Only)
// =====================================================
router.patch(
  "/quotations/:id/status",
  authenticateToken,
  authorizeRoles("enterprise_buyer"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const userId = req.user.id;

      if (!["accepted", "rejected"].includes(status)) {
        return res.status(400).json({ error: "Status must be 'accepted' or 'rejected'." });
      }

      // Verify quotation belongs to a requirement owned by this enterprise buyer
      const [quotes] = await db.query(
        `SELECT eq.*, er.enterprise_id, er.crop_name, f.user_id AS farmer_user_id
         FROM enterprise_quotations eq
         JOIN enterprise_requirements er ON eq.requirement_id = er.id
         JOIN farmers f ON eq.farmer_id = f.id
         WHERE eq.id = ?`,
        [id],
      );

      if (quotes.length === 0) {
        return res.status(404).json({ error: "Quotation not found." });
      }

      if (quotes[0].enterprise_id !== userId) {
        return res
          .status(403)
          .json({ error: "Unauthorized: You do not own this enterprise requirement." });
      }

      await db.query("UPDATE enterprise_quotations SET status = ? WHERE id = ?", [status, id]);

      // Notify farmer
      await db.query(
        `INSERT INTO notifications (user_id, type, title, message, status)
         VALUES (?, 'app', 'Quotation Status Updated', ?, 'pending')`,
        [
          quotes[0].farmer_user_id,
          `Your quotation for ${quotes[0].crop_name} (${quotes[0].offered_quantity} units) has been ${status} by the enterprise buyer.`,
        ],
      );

      res.json({ message: `Quotation status updated to '${status}'.`, status });
    } catch (error) {
      console.error("Update quotation status error:", error);
      res.status(500).json({ error: "Failed to update quotation status." });
    }
  },
);

// =====================================================
// 6. ENTERPRISE PROCUREMENT SUMMARY & ANALYTICS
// =====================================================
router.get("/summary", authenticateToken, authorizeRoles("enterprise_buyer"), async (req, res) => {
  try {
    const userId = req.user.id;

    // Total spend and volume from completed orders
    const [stats] = await db.query(
      `SELECT
         COALESCE(SUM(total_price), 0) AS total_spend,
         COALESCE(SUM(quantity), 0) AS total_volume,
         COUNT(*) AS total_orders,
         COUNT(DISTINCT farmer_id) AS total_suppliers
       FROM orders
       WHERE buyer_id = ? AND order_status IN ('confirmed', 'in_transit', 'delivered', 'completed')`,
      [userId],
    );

    // Top crops procured
    const [topCrops] = await db.query(
      `SELECT crop_name,
              SUM(quantity) AS volume,
              SUM(total_price) AS spend,
              COUNT(*) AS orders_count
       FROM orders
       WHERE buyer_id = ?
       GROUP BY crop_name
       ORDER BY spend DESC
       LIMIT 5`,
      [userId],
    );

    // Recent orders
    const [recentOrders] = await db.query(
      `SELECT o.*, f.farmer_id AS farmer_code, u.name AS farmer_name
       FROM orders o
       JOIN farmers f ON o.farmer_id = f.id
       JOIN users u ON f.user_id = u.id
       WHERE o.buyer_id = ?
       ORDER BY o.created_at DESC
       LIMIT 10`,
      [userId],
    );

    res.json({
      metrics: stats[0],
      topCrops,
      recentOrders,
    });
  } catch (error) {
    console.error("Enterprise summary error:", error);
    res.status(500).json({ error: "Failed to fetch enterprise summary." });
  }
});

// =====================================================
// 7. DOWNLOADABLE PROCUREMENT RECORDS (CSV / JSON)
// =====================================================
router.get(
  "/export-orders",
  authenticateToken,
  authorizeRoles("enterprise_buyer"),
  async (req, res) => {
    try {
      const userId = req.user.id;
      const format = req.query.format || "json";

      const [orders] = await db.query(
        `SELECT
         o.order_number,
         o.crop_name,
         o.quantity,
         o.unit,
         o.unit_price,
         o.total_price,
         o.delivery_mode,
         o.order_status,
         o.payment_status,
         o.confirmed_at,
         o.completed_at,
         f.farmer_id AS supplier_code,
         u.name AS supplier_name,
         u.phone AS supplier_phone
       FROM orders o
       JOIN farmers f ON o.farmer_id = f.id
       JOIN users u ON f.user_id = u.id
       WHERE o.buyer_id = ?
       ORDER BY o.created_at DESC`,
        [userId],
      );

      if (format === "csv") {
        const header =
          "Order Number,Crop,Quantity,Unit,Unit Price (INR),Total Price (INR),Delivery Mode,Order Status,Payment Status,Supplier Code,Supplier Name,Date\n";
        const rows = orders
          .map(
            (o) =>
              `"${o.order_number}","${o.crop_name}",${o.quantity},"${o.unit}",${o.unit_price},${o.total_price},"${o.delivery_mode}","${o.order_status}","${o.payment_status}","${o.supplier_code}","${o.supplier_name}","${o.confirmed_at || ""}"`,
          )
          .join("\n");

        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="agronex_procurement_records.csv"',
        );
        return res.send(header + rows);
      }

      res.json(orders);
    } catch (error) {
      console.error("Export orders error:", error);
      res.status(500).json({ error: "Failed to export orders." });
    }
  },
);

// =====================================================
// 8. ONE-CLICK REPEAT PROCUREMENT REQUEST
// =====================================================
router.post(
  "/orders/:id/repeat",
  authenticateToken,
  authorizeRoles("enterprise_buyer"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const [orders] = await db.query("SELECT * FROM orders WHERE id = ? AND buyer_id = ?", [
        id,
        userId,
      ]);

      if (orders.length === 0) {
        return res.status(404).json({ error: "Original order not found." });
      }

      const originalOrder = orders[0];

      // Check if listing is still active with available stock
      const [listings] = await db.query(
        "SELECT * FROM crop_listings WHERE id = ? AND status = 'active'",
        [originalOrder.listing_id],
      );

      if (listings.length === 0 || parseFloat(listings[0].available_quantity) <= 0) {
        // If original listing is unavailable, create an open enterprise requirement instead!
        const [newReq] = await db.query(
          `INSERT INTO enterprise_requirements
         (enterprise_id, crop_name, required_quantity, unit, target_price, delivery_location, status)
         VALUES (?, ?, ?, ?, ?, ?, 'open')`,
          [
            userId,
            originalOrder.crop_name,
            originalOrder.quantity,
            originalOrder.unit,
            originalOrder.unit_price,
            originalOrder.delivery_address || "Default warehouse",
          ],
        );

        return res.json({
          message:
            "Original listing is sold out. An open bulk demand requirement has been published for farmers to quote on.",
          requirement_id: newReq.insertId,
          type: "requirement",
        });
      }

      // Listing is available, submit a new purchase request
      const requestNumber = `REQ-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const [reqResult] = await db.query(
        `INSERT INTO purchase_requests
       (request_number, listing_id, buyer_id, farmer_id, quantity, unit, offered_price, total_amount, delivery_mode, delivery_address, status, last_counter_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'buyer')`,
        [
          requestNumber,
          originalOrder.listing_id,
          userId,
          originalOrder.farmer_id,
          originalOrder.quantity,
          originalOrder.unit,
          originalOrder.unit_price,
          originalOrder.total_price,
          originalOrder.delivery_mode,
          originalOrder.delivery_address,
        ],
      );

      res.json({
        message: "Repeat purchase request submitted to farmer successfully.",
        request_id: reqResult.insertId,
        request_number: requestNumber,
        type: "request",
      });
    } catch (error) {
      console.error("Repeat order error:", error);
      res.status(500).json({ error: "Failed to initiate repeat procurement." });
    }
  },
);

module.exports = router;

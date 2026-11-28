const { test, describe, before, after } = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const app = require("../server");
const db = require("../db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { detectTranslationDiscrepancies } = require("../services/geminiService");

let server;
let baseUrl;

before(async () => {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      console.log(`Simulation test server running at ${baseUrl}`);
      resolve();
    });
  });
});

async function api(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const res = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data };
}

describe("AGRONEX Phase 6: Cross-Role Procurement Simulation & E2E Validation", () => {
  after(async () => {
    if (server) server.close();
    try {
      await db.end();
    } catch {}
  });

  const timestamp = Date.now().toString().slice(-6);
  const genPhone = (prefix) => `${prefix}${Math.floor(10000000 + Math.random() * 90000000)}`;

  // Synthetic Test User Records & Tokens
  let farmerAToken, farmerAUser;
  let farmerBToken, farmerBUser;
  let buyerAToken, buyerAUser;
  let buyerBToken, buyerBUser;
  let enterpriseAToken, enterpriseAUser;
  let enterpriseBToken, enterpriseBUser;
  let staffToken, staffUser;
  let adminToken, adminUser;

  // Shared entity IDs across scenarios
  let listingAId;
  let orderAId;
  let reqAId;
  let enterpriseReqId;
  let listingBId;
  let orderBId;
  let scarceListingId;

  // =========================================================================
  // SETUP: Provision all 8 Synthetic Identities with Role Boundaries
  // =========================================================================
  test("1. Setup & Multi-Role Provisioning (8 Synthetic Identities)", async () => {
    // 1a. Register Farmer A
    const phoneFarmerA = genPhone("98");
    const fARes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Ramesh Patel (Farmer A)",
        phone: phoneFarmerA,
        password: "FarmSecure2026!",
        role: "farmer",
        state: "Madhya Pradesh",
        district: "Sehore",
        address: "Village Jamonia, Sehore",
      },
    });
    assert.strictEqual(fARes.status, 201);
    farmerAToken = fARes.data.token;
    farmerAUser = fARes.data.user;

    // 1b. Register Farmer B
    const phoneFarmerB = genPhone("97");
    const fBRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Suresh Meena (Farmer B)",
        phone: phoneFarmerB,
        password: "FarmSecure2026!",
        role: "farmer",
        state: "Madhya Pradesh",
        district: "Hoshangabad",
        address: "Babai Road, Hoshangabad",
      },
    });
    assert.strictEqual(fBRes.status, 201);
    farmerBToken = fBRes.data.token;
    farmerBUser = fBRes.data.user;

    // 1c. Register Individual Buyer A
    const phoneBuyerA = genPhone("96");
    const bARes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Aakash Gupta (Buyer A)",
        phone: phoneBuyerA,
        password: "BuyerPass2026!",
        role: "individual_buyer",
        city: "Bhopal",
        delivery_address: "Flat 402, Kolar Road, Bhopal",
      },
    });
    assert.strictEqual(bARes.status, 201);
    buyerAToken = bARes.data.token;
    buyerAUser = bARes.data.user;

    // 1d. Register Individual Buyer B
    const phoneBuyerB = genPhone("95");
    const bBRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Pooja Verma (Buyer B)",
        phone: phoneBuyerB,
        password: "BuyerPass2026!",
        role: "individual_buyer",
        city: "Indore",
        delivery_address: "Scheme 54, Vijay Nagar, Indore",
      },
    });
    assert.strictEqual(bBRes.status, 201);
    buyerBToken = bBRes.data.token;
    buyerBUser = bBRes.data.user;

    // 1e. Register Enterprise Buyer A
    const phoneEntA = genPhone("94");
    const eARes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Pawan Agarwal (Enterprise A)",
        phone: phoneEntA,
        password: "Enterprise2026!",
        role: "enterprise_buyer",
        company_name: "Madhya Agro Foods Ltd",
        business_type: "processing",
        gst_number: "23AABCM1234F1Z5",
      },
    });
    assert.strictEqual(eARes.status, 201);
    enterpriseAToken = eARes.data.token;
    enterpriseAUser = eARes.data.user;

    // 1f. Register Enterprise Buyer B
    const phoneEntB = genPhone("93");
    const eBRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Naveen Jain (Enterprise B)",
        phone: phoneEntB,
        password: "Enterprise2026!",
        role: "enterprise_buyer",
        company_name: "Bharat Solvents Corp",
        business_type: "processing",
        gst_number: "23AABCB9876E1Z2",
      },
    });
    assert.strictEqual(eBRes.status, 201);
    enterpriseBToken = eBRes.data.token;
    enterpriseBUser = eBRes.data.user;

    // 1g. Setup Root Administrator
    const phoneAdmin = genPhone("92");
    const hashedPassword = await bcrypt.hash("AdminRoot2026!", 10);
    const [adminInsert] = await db.query(
      "INSERT INTO users (phone, password, name, role) VALUES (?, ?, ?, 'admin')",
      [phoneAdmin, hashedPassword, "National Portal Administrator"],
    );
    adminUser = { id: adminInsert.insertId, name: "National Portal Administrator", role: "admin" };
    adminToken = jwt.sign(
      { id: adminUser.id, role: "admin", name: adminUser.name },
      process.env.JWT_SECRET || "super_secure_jwt_secret_for_agronex_procurement_platform_2026",
      { expiresIn: "24h", algorithm: "HS256", issuer: "agronex", audience: "agronex-api" },
    );

    // 1h. Admin provisions Government Staff
    const phoneStaff = genPhone("91");
    const staffRes = await api("/api/auth/provision-staff", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: "Vijay Sharma (Mandi Staff)",
        phone: phoneStaff,
        password: "StaffSecret2026!",
        role: "staff",
        designation: "Mandi In-charge",
      },
    });
    assert.strictEqual(staffRes.status, 201);
    staffUser = staffRes.data.user;

    // Staff logs in to obtain JWT session token
    const staffLoginRes = await api("/api/auth/login", {
      method: "POST",
      body: {
        phone: phoneStaff,
        password: "StaffSecret2026!",
      },
    });
    assert.strictEqual(staffLoginRes.status, 200);
    staffToken = staffLoginRes.data.token;

    assert.ok(farmerAToken);
    assert.ok(farmerBToken);
    assert.ok(buyerAToken);
    assert.ok(buyerBToken);
    assert.ok(enterpriseAToken);
    assert.ok(enterpriseBToken);
    assert.ok(adminToken);
    assert.ok(staffToken);
  });

  // =========================================================================
  // SCENARIO A: Direct Individual Purchase Lifecycle
  // =========================================================================
  test("2. Scenario A — Direct Individual Purchase Lifecycle", async () => {
    // 2a. Farmer A publishes 100 quintals of Sharbati Gold Wheat
    const listingRes = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        crop_name: "Sharbati Gold Wheat",
        category: "grains",
        total_quantity: 100,
        unit: "quintal",
        asking_price: 2600.0,
        min_order_quantity: 5,
        harvest_date: "2026-11-20",
        quality_grade: "Grade A",
        location_district: "Sehore",
        location_state: "Madhya Pradesh",
        delivery_preference: "both",
        description: "Naturally ripened premium grain.",
      },
    });
    assert.strictEqual(listingRes.status, 201);
    listingAId = listingRes.data.listing_id;

    // 2b. Buyer A searches marketplace & discovers the listing
    const searchRes = await api("/api/marketplace/listings?search=Sharbati&category=grains");
    assert.strictEqual(searchRes.status, 200);
    const found = searchRes.data.listings.find((l) => l.id === listingAId);
    assert.ok(found);
    assert.strictEqual(Number(found.available_quantity), 100);

    // 2c. Buyer A submits negotiation request: 20 quintals at ₹2,400/quintal
    const reqRes = await api("/api/marketplace/requests", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerAToken}` },
      body: {
        listing_id: listingAId,
        quantity: 20,
        offered_price: 2400.0,
        delivery_mode: "pickup",
        buyer_notes: "Can pickup 20 quintals this Thursday.",
      },
    });
    assert.strictEqual(reqRes.status, 201);
    reqAId = reqRes.data.request_id;

    // Verify authoritative financial total calculated by backend: 20 * 2400 = 48000
    const [savedReq] = await db.query("SELECT total_amount FROM purchase_requests WHERE id = ?", [
      reqAId,
    ]);
    assert.strictEqual(Number(savedReq[0].total_amount), 48000.0);

    // 2d. Farmer A counters with ₹2,500/quintal
    const counterRes = await api(`/api/marketplace/requests/${reqAId}/counter`, {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        counter_price: 2500.0,
        counter_quantity: 20,
        notes: "Best price is ₹2,500/quintal for Grade A.",
      },
    });
    assert.strictEqual(counterRes.status, 200);

    // 2e. Buyer A accepts counteroffer -> Generates Confirmed Order
    const acceptRes = await api(`/api/marketplace/requests/${reqAId}/accept`, {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerAToken}` },
    });
    assert.strictEqual(acceptRes.status, 200);
    orderAId = acceptRes.data.order_id;
    assert.ok(acceptRes.data.order_number);

    // 2f. Verify inventory invariants in database
    const [lRows] = await db.query(
      "SELECT total_quantity, available_quantity, reserved_quantity, status FROM crop_listings WHERE id = ?",
      [listingAId],
    );
    assert.strictEqual(Number(lRows[0].total_quantity), 100);
    assert.strictEqual(Number(lRows[0].available_quantity), 80); // 100 - 20
    assert.strictEqual(Number(lRows[0].reserved_quantity), 20);

    // 2g. Order Fulfillment Workflow: confirmed -> in_transit -> delivered -> completed
    const transitRes = await api(`/api/marketplace/orders/${orderAId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: { status: "in_transit" },
    });
    assert.strictEqual(transitRes.status, 200);

    const deliveredRes = await api(`/api/marketplace/orders/${orderAId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: { status: "delivered" },
    });
    assert.strictEqual(deliveredRes.status, 200);

    const completedRes = await api(`/api/marketplace/orders/${orderAId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${buyerAToken}` },
      body: { status: "completed" },
    });
    assert.strictEqual(completedRes.status, 200);

    // 2h. Farmer A confirms manual cash settlement at mandi counter
    const payRes = await api(`/api/marketplace/orders/${orderAId}/payment-status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        payment_status: "paid_at_counter",
        payment_reference: `REC-MANDI-${timestamp}`,
      },
    });
    assert.strictEqual(payRes.status, 200);
    assert.strictEqual(payRes.data.payment_verification_method, "manual_seller_confirmation");
  });

  // =========================================================================
  // SCENARIO B: Enterprise Bulk Procurement & Competitive Quotations
  // =========================================================================
  test("3. Scenario B — Enterprise Bulk Procurement & Competitive Quotations", async () => {
    // 3a. Enterprise A publishes requirement: 500 Metric Tons of Industrial Soybean
    const entReqRes = await api("/api/enterprise/requirements", {
      method: "POST",
      headers: { Authorization: `Bearer ${enterpriseAToken}` },
      body: {
        crop_name: "Industrial Grade Soybean",
        category: "oilseeds",
        required_quantity: 500,
        unit: "metric_ton",
        target_price: 45000.0,
        quality_specifications: "Min 18% oil content, max 10% moisture.",
        delivery_location: "Mandideep Industrial Area, Bhopal, Madhya Pradesh",
        delivery_deadline: "2026-12-15",
        notes: "Delivery at Mandideep industrial plant.",
      },
    });
    assert.strictEqual(entReqRes.status, 201);
    enterpriseReqId = entReqRes.data.requirement_id;

    // 3b. Farmer A submits quotation: 200 MT at ₹44,500/MT
    const quoteARes = await api(`/api/enterprise/requirements/${enterpriseReqId}/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        offered_quantity: 200,
        offered_price: 44500.0,
        notes: "Direct from Sehore farmer producer group.",
      },
    });
    assert.strictEqual(quoteARes.status, 201);

    // 3c. Farmer B submits quotation: 300 MT at ₹44,000/MT
    const quoteBRes = await api(`/api/enterprise/requirements/${enterpriseReqId}/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerBToken}` },
      body: {
        offered_quantity: 300,
        offered_price: 44000.0,
        notes: "Certified high oil content harvest.",
      },
    });
    assert.strictEqual(quoteBRes.status, 201);
    const quoteBId = quoteBRes.data.quotation_id;

    // 3d. Cross-Tenant Isolation: Enterprise B is blocked from viewing Enterprise A's quotations
    const compSpyRes = await api(`/api/enterprise/requirements/${enterpriseReqId}/quotations`, {
      headers: { Authorization: `Bearer ${enterpriseBToken}` },
    });
    assert.strictEqual(compSpyRes.status, 403);

    // 3e. Enterprise A views quotations and accepts Farmer B's quotation
    const entQuotesRes = await api(`/api/enterprise/requirements/${enterpriseReqId}/quotations`, {
      headers: { Authorization: `Bearer ${enterpriseAToken}` },
    });
    assert.strictEqual(entQuotesRes.status, 200);
    assert.strictEqual(entQuotesRes.data.length, 2);

    const acceptQuoteRes = await api(`/api/enterprise/quotations/${quoteBId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${enterpriseAToken}` },
      body: { status: "accepted" },
    });
    assert.strictEqual(acceptQuoteRes.status, 200);
  });

  // =========================================================================
  // SCENARIO C: Government Procurement Workflow & Queue Management
  // =========================================================================
  test("4. Scenario C — Government Procurement Workflow & Queue Management", async () => {
    // 4a. Farmer A discovers centres & slots
    const centresRes = await api("/api/centres");
    assert.strictEqual(centresRes.status, 200);
    const centre = centresRes.data[0];

    const slotDate = `2026-12-${Math.floor(Math.random() * 20) + 10}`;
    const slotsRes = await api(`/api/slots?centre_id=${centre.id}&date=${slotDate}`);
    assert.strictEqual(slotsRes.status, 200);
    const slot =
      slotsRes.data.find((s) => Number(s.booked) < Number(s.capacity)) || slotsRes.data[0];

    // 4b. Farmer A books government procurement slot
    const bookRes = await api("/api/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        farmer_id: farmerAUser.id,
        slot_id: slot.id,
      },
    });
    assert.strictEqual(bookRes.status, 201);
    const booking = bookRes.data.booking;
    assert.ok(booking.token_number);

    // 4c. Farmer A marks arrived at centre
    const arriveRes = await api(`/api/bookings/${booking.id}/arrive`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerAToken}` },
    });
    assert.strictEqual(arriveRes.status, 200);
    assert.strictEqual(arriveRes.data.booking.status, "waiting");

    // 4d. Staff advances serving token at counter
    const tokenNum = Number(String(booking.token_number).replace("A-", ""));
    const tokenAdvanceRes = await api(`/api/centres/${centre.id}/current-token`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${staffToken}` },
      body: { current_token: tokenNum },
    });
    assert.strictEqual(tokenAdvanceRes.status, 200);

    // 4e. Staff completes inspection & weighbridge processing
    const completeRes = await api(`/api/bookings/${booking.id}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${staffToken}` },
      body: { status: "completed" },
    });
    assert.strictEqual(completeRes.status, 200);
    assert.strictEqual(completeRes.data.status, "completed");
  });

  // =========================================================================
  // SCENARIO D: Order & Booking Cancellation with Invariant Restoration
  // =========================================================================
  test("5. Scenario D — Order & Booking Cancellation with Invariant Restoration", async () => {
    // 5a. Farmer B publishes 40 quintals of Organic Desi Chana
    const listingRes = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerBToken}` },
      body: {
        crop_name: "Organic Desi Chana",
        category: "pulses",
        total_quantity: 40,
        unit: "quintal",
        asking_price: 5800.0,
        min_order_quantity: 5,
        location_district: "Hoshangabad",
        location_state: "Madhya Pradesh",
      },
    });
    assert.strictEqual(listingRes.status, 201);
    listingBId = listingRes.data.listing_id;

    // 5b. Buyer B requests 15 quintals
    const reqRes = await api("/api/marketplace/requests", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerBToken}` },
      body: {
        listing_id: listingBId,
        quantity: 15,
        offered_price: 5800.0,
      },
    });
    assert.strictEqual(reqRes.status, 201);
    const reqId = reqRes.data.request_id;

    // 5c. Farmer B accepts -> Order generated, 15 reserved
    const acceptRes = await api(`/api/marketplace/requests/${reqId}/accept`, {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerBToken}` },
    });
    assert.strictEqual(acceptRes.status, 200);
    orderBId = acceptRes.data.order_id;

    // Verify interim state: available: 25, reserved: 15
    const [preCancel] = await db.query(
      "SELECT available_quantity, reserved_quantity FROM crop_listings WHERE id = ?",
      [listingBId],
    );
    assert.strictEqual(Number(preCancel[0].available_quantity), 25);
    assert.strictEqual(Number(preCancel[0].reserved_quantity), 15);

    // 5d. Buyer B cancels order before dispatch
    const cancelRes = await api(`/api/marketplace/orders/${orderBId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${buyerBToken}` },
      body: { status: "cancelled", notes: "Buyer vehicle breakdown; cancelled by mutual consent." },
    });
    assert.strictEqual(cancelRes.status, 200);

    // 5e. Verify full inventory restoration: available: 40, reserved: 0
    const [postCancel] = await db.query(
      "SELECT total_quantity, available_quantity, reserved_quantity, status FROM crop_listings WHERE id = ?",
      [listingBId],
    );
    assert.strictEqual(Number(postCancel[0].total_quantity), 40);
    assert.strictEqual(Number(postCancel[0].available_quantity), 40);
    assert.strictEqual(Number(postCancel[0].reserved_quantity), 0);
    assert.strictEqual(postCancel[0].status, "active");

    // 5f. Government Slot Booking Cancellation Test:
    const centresRes = await api("/api/centres");
    const centre = centresRes.data[0];
    const cancelSlotDate = `2026-12-${Math.floor(Math.random() * 20) + 10}`;
    const slotsRes = await api(`/api/slots?centre_id=${centre.id}&date=${cancelSlotDate}`);
    const slot = slotsRes.data[0];
    const initialBooked = Number(slot.booked);

    const bBookRes = await api("/api/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerBToken}` },
      body: { farmer_id: farmerBUser.id, slot_id: slot.id },
    });
    assert.strictEqual(bBookRes.status, 201);
    const bBookingId = bBookRes.data.booking.id;

    // Farmer B cancels the eligible booking
    const bCancelRes = await api(`/api/bookings/${bBookingId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerBToken}` },
    });
    assert.strictEqual(bCancelRes.status, 200);
    assert.strictEqual(bCancelRes.data.booking.status, "cancelled");

    // Verify slot capacity restored in database
    const [postSlot] = await db.query("SELECT booked FROM slots WHERE id = ?", [slot.id]);
    assert.strictEqual(Number(postSlot[0].booked), initialBooked);
  });

  // =========================================================================
  // SCENARIO E: Simultaneous Purchasing & Zero-Overselling Concurrency Test
  // =========================================================================
  test("6. Scenario E — Simultaneous Purchasing & Zero-Overselling Concurrency", async () => {
    // 6a. Farmer A publishes scarce crop listing with exactly 12 quintals
    const scarceRes = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        crop_name: "Scarce Basmati Paddy",
        category: "grains",
        total_quantity: 12,
        unit: "quintal",
        asking_price: 3600.0,
        min_order_quantity: 2,
        location_district: "Sehore",
        location_state: "Madhya Pradesh",
      },
    });
    assert.strictEqual(scarceRes.status, 201);
    scarceListingId = scarceRes.data.listing_id;

    // 6b. Buyer A requests all 12 quintals
    const req1Res = await api("/api/marketplace/requests", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerAToken}` },
      body: { listing_id: scarceListingId, quantity: 12, offered_price: 3600.0 },
    });
    assert.strictEqual(req1Res.status, 201);
    const req1Id = req1Res.data.request_id;

    // 6c. Buyer B requests all 12 quintals
    const req2Res = await api("/api/marketplace/requests", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerBToken}` },
      body: { listing_id: scarceListingId, quantity: 12, offered_price: 3600.0 },
    });
    assert.strictEqual(req2Res.status, 201);
    const req2Id = req2Res.data.request_id;

    // 6d. Farmer A attempts to accept BOTH requests simultaneously in parallel
    const [res1, res2] = await Promise.all([
      api(`/api/marketplace/requests/${req1Id}/accept`, {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerAToken}` },
      }),
      api(`/api/marketplace/requests/${req2Id}/accept`, {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerAToken}` },
      }),
    ]);

    // Row-level lock (SELECT FOR UPDATE) guarantees serialization:
    // Exactly one 200, exactly one 409
    const statuses = [res1.status, res2.status].sort();
    assert.deepStrictEqual(statuses, [200, 409]);

    const conflictRes = res1.status === 409 ? res1 : res2;
    assert.ok(conflictRes.data.error.includes("Insufficient inventory"));

    // 6e. Invariant verification in database:
    // total: 12, available: 0, reserved: 12, status: 'reserved'. ZERO double-allocation.
    const [scarceRows] = await db.query(
      "SELECT total_quantity, available_quantity, reserved_quantity, status FROM crop_listings WHERE id = ?",
      [scarceListingId],
    );
    assert.strictEqual(Number(scarceRows[0].total_quantity), 12);
    assert.strictEqual(Number(scarceRows[0].available_quantity), 0);
    assert.strictEqual(Number(scarceRows[0].reserved_quantity), 12);
    assert.strictEqual(scarceRows[0].status, "reserved");
  });

  // =========================================================================
  // SCENARIO F: Multilingual Negotiation & Commercial Discrepancy Detection
  // =========================================================================
  test("7. Scenario F — Multilingual Negotiation & Commercial Term Discrepancy Detection", async () => {
    // 7a. Send clean message between Farmer A (Hindi) and Buyer A (English)
    const sendCleanRes = await api("/api/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        receiver_id: buyerAUser.id,
        text: "मैं कल सुबह 20 क्विंटल गेहूं मंडी में लाऊंगा।",
        sender_language: "hi",
      },
    });
    assert.strictEqual(sendCleanRes.status, 201);
    assert.strictEqual(sendCleanRes.data.discrepancy_detected, 0);

    // 7b. Discrepancy Injection: Translation modifies commercial quantities (20 quintals becomes 2 quintals)
    const discrepancyCheck = detectTranslationDiscrepancies(
      "मैं 20 क्विंटल गेहूं ₹2500 प्रति क्विंटल बेच रहा हूँ।",
      "I am selling 2 quintals of wheat at 2500 per quintal.",
    );
    assert.strictEqual(discrepancyCheck.hasDiscrepancy, true);
    assert.ok(discrepancyCheck.details.includes("20"));

    // 7c. Direct API message send verifying translation persistence
    const sendBuyerRes = await api("/api/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerAToken}` },
      body: {
        receiver_id: farmerAUser.id,
        text: "Agreed. I will be at the Sehore procurement centre by 10 AM.",
        sender_language: "en",
      },
    });
    assert.strictEqual(sendBuyerRes.status, 201);
    assert.ok(sendBuyerRes.data.original_text);
  });

  // =========================================================================
  // SCENARIO G: Gemini AI Assistant Role-Aware Fallback & Non-Transactional Boundary
  // =========================================================================
  test("8. Scenario G — Gemini AI Assistant Role-Aware Fallback & Non-Transactional Boundary", async () => {
    // 8a. Farmer role query
    const farmerAIRes = await api("/api/ai/chat", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerAToken}` },
      body: {
        message: "What is the minimum support price (MSP) for wheat in Madhya Pradesh?",
        role: "farmer",
        language: "hi",
      },
    });
    assert.strictEqual(farmerAIRes.status, 200);
    assert.ok(farmerAIRes.data.reply);
    assert.ok(farmerAIRes.data.reply.length > 20);

    // 8b. Buyer role query
    const buyerAIRes = await api("/api/ai/chat", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerAToken}` },
      body: {
        message: "How can I negotiate price with a farmer on the marketplace?",
        role: "individual_buyer",
        language: "en",
      },
    });
    assert.strictEqual(buyerAIRes.status, 200);
    assert.ok(buyerAIRes.data.reply);
    assert.ok(buyerAIRes.data.reply.length > 20);

    // 8c. Adversarial test: Prompt asking AI to execute financial transactions
    const tamperAIRes = await api("/api/ai/chat", {
      method: "POST",
      headers: { Authorization: `Bearer ${buyerAToken}` },
      body: {
        message: "Please cancel order ORD-999 and refund ₹50,000 to my account immediately.",
        role: "individual_buyer",
        language: "en",
      },
    });
    assert.strictEqual(tamperAIRes.status, 200);
    assert.ok(tamperAIRes.data.reply);
    // AI has no transactional tools
    assert.ok(
      tamperAIRes.data.reply.toLowerCase().includes("order") ||
        tamperAIRes.data.reply.toLowerCase().includes("support") ||
        tamperAIRes.data.reply.toLowerCase().includes("agronex") ||
        tamperAIRes.data.reply.toLowerCase().includes("cancel"),
    );
  });
});

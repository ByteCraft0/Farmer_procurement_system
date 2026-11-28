const { test, describe, before, after } = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const app = require("../server");
const db = require("../db");

let server;
let baseUrl;

before(async () => {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      console.log(`Test server running at ${baseUrl}`);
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

describe("AGRONEX Hybrid Procurement & Private Marketplace Integration Tests", () => {
  after(async () => {
    if (server) {
      server.close();
    }
    try {
      await db.end();
    } catch {}
  });

  let farmerToken;
  let farmerUser;
  let individualBuyerToken;
  let individualBuyerUser;
  let enterpriseBuyerToken;
  let enterpriseBuyerUser;
  let testCentreId;
  let testSlotId;
  let createdListingId;
  let createdRequestId;
  let createdOrderId;

  const testSuffix = Date.now().toString().slice(-6);

  test("1. Root & Health Check", async () => {
    const res = await api("/");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, "running");
    assert.ok(Array.isArray(res.data.channels));
  });

  test("2. Existing Government Procurement: Centres and Slots", async () => {
    const resCentres = await api("/api/centres");
    assert.strictEqual(resCentres.status, 200);
    assert.ok(Array.isArray(resCentres.data));
    assert.ok(resCentres.data.length > 0);

    testCentreId = resCentres.data[0].id;
    const testDate = `2026-12-${String(10 + (Math.floor(Date.now() / 1000) % 18)).padStart(2, "0")}`;
    const resSlots = await api(`/api/slots?centre_id=${testCentreId}&date=${testDate}`);
    assert.strictEqual(resSlots.status, 200);
    assert.ok(Array.isArray(resSlots.data));
    assert.ok(resSlots.data.length > 0);
    const availableSlot =
      resSlots.data.find((s) => s.status === "available" && s.booked < s.capacity) ||
      resSlots.data[0];
    testSlotId = availableSlot.id;
  });

  test("3. Registration & RBAC: Farmer, Individual Buyer, Enterprise Buyer", async () => {
    // 3a. Register Farmer
    const farmerRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: `Test Farmer ${testSuffix}`,
        phone: `8800${testSuffix}`,
        password: "Password123!",
        role: "farmer",
        village: "Rampur",
        preferred_language: "hi",
      },
    });
    assert.strictEqual(farmerRes.status, 201);
    assert.ok(farmerRes.data.token);
    assert.strictEqual(farmerRes.data.user.role, "farmer");
    farmerToken = farmerRes.data.token;
    farmerUser = farmerRes.data.user;

    // 3b. Register Individual Buyer
    const buyerRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: `Individual Buyer ${testSuffix}`,
        phone: `8801${testSuffix}`,
        password: "Password123!",
        role: "individual_buyer",
        city: "Indore",
        state: "Madhya Pradesh",
        preferred_language: "en",
      },
    });
    assert.strictEqual(buyerRes.status, 201);
    assert.ok(buyerRes.data.token);
    assert.strictEqual(buyerRes.data.user.role, "individual_buyer");
    individualBuyerToken = buyerRes.data.token;
    individualBuyerUser = buyerRes.data.user;

    // 3c. Register Enterprise Buyer
    const enterpriseRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: `Enterprise Exec ${testSuffix}`,
        phone: `8802${testSuffix}`,
        password: "Password123!",
        role: "enterprise_buyer",
        company_name: `AgroFoods Ltd ${testSuffix}`,
        business_type: "processing",
        gst_number: "23AABCT1332L1Z5",
        city: "Bhopal",
        state: "Madhya Pradesh",
        preferred_language: "pa",
      },
    });
    assert.strictEqual(enterpriseRes.status, 201);
    assert.ok(enterpriseRes.data.token);
    assert.strictEqual(enterpriseRes.data.user.role, "enterprise_buyer");
    enterpriseBuyerToken = enterpriseRes.data.token;
    enterpriseBuyerUser = enterpriseRes.data.user;
  });

  test("4. Authentication Login & Profile Retrieval", async () => {
    const loginRes = await api("/api/auth/login", {
      method: "POST",
      body: {
        phone: `8800${testSuffix}`,
        password: "Password123!",
      },
    });
    assert.strictEqual(loginRes.status, 200);
    assert.strictEqual(loginRes.data.user.role, "farmer");
    assert.strictEqual(loginRes.data.user.preferred_language, "hi");

    const meRes = await api("/api/auth/me", {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.data.user.name, `Test Farmer ${testSuffix}`);
    assert.ok(meRes.data.user.profile);
  });

  test("5. Hybrid Capability: Farmer books Government Procurement slot & gets token", async () => {
    const bookingRes = await api("/api/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        farmer_id: farmerUser.id,
        slot_id: testSlotId,
      },
    });
    assert.strictEqual(bookingRes.status, 201);
    assert.ok(bookingRes.data.booking);
    assert.ok(bookingRes.data.booking.token_number);
    assert.strictEqual(bookingRes.data.booking.status, "booked");

    // Verify centre queue has the booking
    const queueRes = await api(`/api/bookings?centre_id=${testCentreId}&slot_id=${testSlotId}`);
    assert.strictEqual(queueRes.status, 200);
    const found = queueRes.data.find((b) => b.id === bookingRes.data.booking.id);
    assert.ok(found);

    // Verify government notification was dispatched to farmer
    const notifRes = await api(`/api/notifications/${farmerUser.id}`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    assert.strictEqual(notifRes.status, 200);
    assert.ok(notifRes.data.length > 0);
  });

  test("6. Private Marketplace: Same Farmer creates crop listing", async () => {
    const listingRes = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        crop_name: "Sharbati Wheat",
        category: "grains",
        total_quantity: 100,
        unit: "quintal",
        asking_price: 2800,
        min_order_quantity: 5,
        harvest_date: "2026-11-20",
        quality_grade: "Grade A",
        location_district: "Sehore",
        location_state: "Madhya Pradesh",
        delivery_preference: "both",
        description: "Premium Golden Sharbati wheat, freshly harvested, sun-dried.",
      },
    });
    assert.strictEqual(listingRes.status, 201);
    assert.ok(listingRes.data.listing_id);
    createdListingId = listingRes.data.listing_id;

    // Verify in my-listings
    const myListingsRes = await api("/api/marketplace/my-listings", {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    assert.strictEqual(myListingsRes.status, 200);
    const found = myListingsRes.data.find((l) => l.id === createdListingId);
    assert.ok(found);
    assert.strictEqual(Number(found.available_quantity), 100);
    assert.strictEqual(Number(found.reserved_quantity), 0);
  });

  test("7. Marketplace Discovery & Search with Pagination", async () => {
    const searchRes = await api("/api/marketplace/listings?search=Sharbati&category=grains");
    assert.strictEqual(searchRes.status, 200);
    assert.ok(searchRes.data.listings);
    assert.ok(searchRes.data.pagination);
    assert.ok(searchRes.data.listings.length > 0);

    // Verify privacy: private phone and exact residential address are NOT exposed
    const sample = searchRes.data.listings[0];
    assert.ok(sample.farmer_code);
    assert.strictEqual(sample.farmer_phone, undefined);
    assert.strictEqual(sample.address, undefined);
  });

  test("8. Buyer Submits Purchase Request", async () => {
    const reqRes = await api("/api/marketplace/requests", {
      method: "POST",
      headers: { Authorization: `Bearer ${individualBuyerToken}` },
      body: {
        listing_id: createdListingId,
        quantity: 20,
        offered_price: 2700,
        delivery_mode: "pickup",
        buyer_notes: "Looking to purchase 20 quintals Sharbati wheat for family consumption.",
      },
    });
    assert.strictEqual(reqRes.status, 201);
    assert.ok(reqRes.data.request_id);
    createdRequestId = reqRes.data.request_id;
  });

  test("9. Farmer Submits Counteroffer", async () => {
    const counterRes = await api(`/api/marketplace/requests/${createdRequestId}/counter`, {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        counter_price: 2750,
        counter_quantity: 20,
        notes: "Can provide 20 quintals at ₹2,750 per quintal including packing bags.",
      },
    });
    assert.strictEqual(counterRes.status, 200);

    // Verify negotiation history
    const detailRes = await api(`/api/marketplace/requests/${createdRequestId}`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    assert.strictEqual(detailRes.status, 200);
    assert.strictEqual(detailRes.data.request.status, "farmer_countered");
    assert.ok(detailRes.data.history.length >= 2);
  });

  test("10. Buyer Accepts Offer -> Atomic Order Creation & Inventory Reservation", async () => {
    const acceptRes = await api(`/api/marketplace/requests/${createdRequestId}/accept`, {
      method: "POST",
      headers: { Authorization: `Bearer ${individualBuyerToken}` },
    });
    assert.strictEqual(acceptRes.status, 200);
    assert.ok(acceptRes.data.order_id);
    assert.ok(acceptRes.data.order_number);
    createdOrderId = acceptRes.data.order_id;

    // CRITICAL: Verify inventory deduction and reservation in database
    const myListingsRes = await api("/api/marketplace/my-listings", {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    const listing = myListingsRes.data.find((l) => l.id === createdListingId);
    assert.ok(listing);
    // 100 total - 20 ordered = 80 available, 20 reserved
    assert.strictEqual(Number(listing.available_quantity), 80);
    assert.strictEqual(Number(listing.reserved_quantity), 20);
  });

  test("11. Order Tracking and Status Updates", async () => {
    // Buyer checks orders
    const ordersRes = await api("/api/marketplace/orders", {
      headers: { Authorization: `Bearer ${individualBuyerToken}` },
    });
    assert.strictEqual(ordersRes.status, 200);
    const order = ordersRes.data.find((o) => o.id === createdOrderId);
    assert.ok(order);
    assert.strictEqual(order.order_status, "confirmed");

    // Farmer updates status to in_transit
    const updateRes = await api(`/api/marketplace/orders/${createdOrderId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: { status: "in_transit", notes: "Produce loaded on transport." },
    });
    assert.strictEqual(updateRes.status, 200);

    // Farmer updates payment status
    const payRes = await api(`/api/marketplace/orders/${createdOrderId}/payment-status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: { payment_status: "paid_at_counter" },
    });
    assert.strictEqual(payRes.status, 200);
    assert.strictEqual(payRes.data.payment_status, "paid_at_counter");
  });

  test("12. Enterprise Bulk Requirements & Farmer Quotations", async () => {
    // Enterprise posts requirement
    const reqRes = await api("/api/enterprise/requirements", {
      method: "POST",
      headers: { Authorization: `Bearer ${enterpriseBuyerToken}` },
      body: {
        crop_name: "Paddy Basmati 1121",
        category: "grains",
        required_quantity: 500,
        unit: "quintal",
        target_price: 3600,
        quality_specifications: "Moisture < 12%, grain length > 8.3mm",
        delivery_location: "Bhopal Central Mill",
      },
    });
    assert.strictEqual(reqRes.status, 201);
    const reqId = reqRes.data.requirement_id;

    // Farmer submits quotation
    const quoteRes = await api(`/api/enterprise/requirements/${reqId}/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        offered_quantity: 150,
        offered_price: 3550,
        notes: "Grade A certified Basmati ready for delivery.",
      },
    });
    assert.strictEqual(quoteRes.status, 201);

    // Enterprise checks procurement summary
    const summaryRes = await api("/api/enterprise/summary", {
      headers: { Authorization: `Bearer ${enterpriseBuyerToken}` },
    });
    assert.strictEqual(summaryRes.status, 200);
    assert.ok(summaryRes.data.metrics);
  });

  test("13. Multilingual Messaging between Farmer and Buyer", async () => {
    // Farmer sends message to Buyer
    const sendRes = await api("/api/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        receiver_id: individualBuyerUser.id,
        text: "नमस्ते, आपका गेहूँ का आर्डर तैयार है। (Order is ready for pickup.)",
        sender_language: "hi",
      },
    });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(
      sendRes.data.original_text,
      "नमस्ते, आपका गेहूँ का आर्डर तैयार है। (Order is ready for pickup.)",
    );

    // Buyer checks conversation
    const convoRes = await api("/api/messages/conversations", {
      headers: { Authorization: `Bearer ${individualBuyerToken}` },
    });
    assert.strictEqual(convoRes.status, 200);
    assert.ok(convoRes.data.length > 0);
  });

  test("14. Gemini AI Assistant: Role-aware responses & fallback resilience", async () => {
    const aiRes = await api("/api/ai/chat", {
      method: "POST",
      body: {
        message: "How do I book a slot for wheat procurement at the grain centre?",
        role: "farmer",
        language: "en",
      },
    });
    assert.strictEqual(aiRes.status, 200);
    assert.ok(aiRes.data.reply);
    assert.ok(aiRes.data.reply.length > 20);

    // Supported languages list
    const langRes = await api("/api/ai/languages");
    assert.strictEqual(langRes.status, 200);
    assert.ok(Array.isArray(langRes.data.languages));
    assert.strictEqual(langRes.data.languages.length, 11);
  });
});

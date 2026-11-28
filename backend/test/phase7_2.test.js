const { test, describe, before, after } = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const app = require("../server");
const db = require("../db");

let server;
let baseUrl;
let farmerToken;
let buyerToken;

before(async () => {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      console.log(`Phase 7.2 test server running at ${baseUrl}`);
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    if (typeof server.closeAllConnections === "function") {
      server.closeAllConnections();
    } else if (typeof server.closeIdleConnections === "function") {
      server.closeIdleConnections();
    }
    server.close();
  }
  try {
    await db.end();
  } catch {}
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
  return { status: res.status, data };
}

describe("AGRONEX Phase 7.2 Verification & Regression Suite", () => {
  test("1. Setup Test Identities (Farmer & Buyer)", async () => {
    const timestamp = Date.now().toString().slice(-6);
    const farmerPhone = `98765${timestamp}`;
    const buyerPhone = `98764${timestamp}`;

    // Register Farmer
    const regFarmer = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Phase72 Farmer",
        phone: farmerPhone,
        password: "ValidPassword123!",
        role: "farmer",
        address: "Ludhiana Mandi",
        village: "Sarabha",
        state: "Punjab",
        district: "Ludhiana",
      },
    });
    assert.strictEqual(regFarmer.status, 201);
    farmerToken = regFarmer.data.token;

    // Register Buyer
    const regBuyer = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: "Phase72 Buyer",
        phone: buyerPhone,
        password: "ValidPassword123!",
        role: "individual_buyer",
        address: "Chandigarh Sector 17",
      },
    });
    assert.strictEqual(regBuyer.status, 201);
    buyerToken = regBuyer.data.token;
  });

  test("2. Mandatory PIN Code: Valid 6-digit PIN code succeeds", async () => {
    const res = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        crop_name: "Phase 7.2 Basmati Paddy",
        category: "grains",
        total_quantity: 50,
        unit: "quintal",
        asking_price: 3200,
        min_order_quantity: 5,
        location_district: "Ludhiana",
        location_state: "Punjab",
        location_pincode: "141001",
        location_locality: "Sarabha Nagar Mandi",
        quality_grade: "Grade A",
      },
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.data.listing_id);

    // Verify canonical_quantity_kg is 5,000 kg (50 quintals * 100)
    const [rows] = await db.query(
      "SELECT canonical_quantity_kg, location_pincode FROM crop_listings WHERE id = ?",
      [res.data.listing_id],
    );
    assert.strictEqual(rows[0].location_pincode, "141001");
    assert.strictEqual(Number(rows[0].canonical_quantity_kg), 5000);
  });

  test("3. Mandatory PIN Code Defense: Malformed or invalid PIN codes are rejected", async () => {
    // Malformed: too short (5 digits)
    const shortPin = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        crop_name: "Wheat",
        category: "grains",
        total_quantity: 20,
        unit: "quintal",
        asking_price: 2500,
        location_district: "Ludhiana",
        location_state: "Punjab",
        location_pincode: "14100", // 5 digits
      },
    });
    assert.strictEqual(shortPin.status, 400);

    // Malformed: starts with 0
    const zeroPin = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        crop_name: "Wheat",
        category: "grains",
        total_quantity: 20,
        unit: "quintal",
        asking_price: 2500,
        location_district: "Ludhiana",
        location_state: "Punjab",
        location_pincode: "041001", // starts with 0
      },
    });
    assert.strictEqual(zeroPin.status, 400);

    // Malformed: alphabetic
    const alphaPin = await api("/api/marketplace/listings", {
      method: "POST",
      headers: { Authorization: `Bearer ${farmerToken}` },
      body: {
        crop_name: "Wheat",
        category: "grains",
        total_quantity: 20,
        unit: "quintal",
        asking_price: 2500,
        location_district: "Ludhiana",
        location_state: "Punjab",
        location_pincode: "ABCDEF",
      },
    });
    assert.strictEqual(alphaPin.status, 400);
  });

  test("4. Marketplace Filtering by PIN Code and Quality Grade", async () => {
    const res = await api("/api/marketplace/listings?pincode=141001&grade=Grade A");
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.listings.length > 0);
    for (const listing of res.data.listings) {
      assert.strictEqual(listing.location_pincode, "141001");
      assert.strictEqual(listing.quality_grade, "Grade A");
      assert.ok(listing.canonical_quantity_kg !== undefined);
    }
  });

  test("5. Automated 3-Day Token Cycle Queue Overview Endpoint", async () => {
    const res = await api("/api/centres/queue-overview");
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.data));
    assert.ok(res.data.length > 0);

    const centre = res.data[0];
    assert.ok(centre.centre_id);
    assert.ok(centre.centre_name);
    assert.ok(centre.active_cycle_number >= 1);
    assert.ok(centre.cycle_start);
    assert.ok(centre.cycle_end);
    assert.ok(centre.next_cycle_reset);
    assert.ok(centre.serving_token !== undefined);
    assert.ok(["operational", "open", "idle"].includes(centre.status));
  });

  test("6. Gemini Audio Transcription Security & Validation", async () => {
    // Missing audio should return 400
    const missingAudio = await api("/api/ai/transcribe-audio", {
      method: "POST",
      body: { mime_type: "audio/webm" },
    });
    assert.strictEqual(missingAudio.status, 400);

    // Unsupported MIME type should return 400
    const badMime = await api("/api/ai/transcribe-audio", {
      method: "POST",
      body: { audio: "dGVzdA==", mime_type: "application/pdf" },
    });
    assert.strictEqual(badMime.status, 400);

    // Audio payload exceeding max size (14MB base64) should return 413
    const oversizedAudio = "A".repeat(15 * 1024 * 1024);
    const tooLarge = await api("/api/ai/transcribe-audio", {
      method: "POST",
      body: { audio: oversizedAudio, mime_type: "audio/webm" },
    });
    assert.strictEqual(tooLarge.status, 413);
  });
});

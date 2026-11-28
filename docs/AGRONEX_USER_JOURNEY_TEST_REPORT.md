# AGRONEX — User Journey End-to-End Test Report

**Phase 6: Complete End-to-End Testing & Functional Stabilization**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. Executive Summary

This report documents the verification of complete, multi-step user journeys connecting all 6 platform roles across the **AGRONEX Hybrid Procurement Platform**.

Each journey was executed using synthetic test accounts, validating the exact sequences of user actions, API calls, database mutations, role boundaries, and frontend state transitions.

---

## 2. Journey 1: The Hybrid Farmer Experience

### 2.1 Persona & Objectives

- **User:** Ramesh Patel (Farmer A) | Phone: `98XXXXXXXX`
- **Location:** Sehore District, Madhya Pradesh (Landholding: 12.5 acres)
- **Primary Goal:** Participate in government MSP procurement while simultaneously selling premium wheat directly to private buyers at market rates.

### 2.2 Execution Steps & Validation

```
[1. Onboarding] -> [2. Govt Procurement] -> [3. Private Sale] -> [4. Enterprise Quotation]
```

1. **Registration & Session Authentication:**
   - **Action:** POST to `/api/auth/register` with role `farmer`, land area, district, and password adhering to NIST SP 800-63B.
   - **Verification:** User record created in `users` and linked row created in `farmers` with code `FAR-XXXX`. Pinned HS256 JWT returned and stored in `localStorage`.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 1).

2. **Government Mandi Centre Discovery & Slot Booking:**
   - **Action:** Farmer navigates to `/farmer`, views Sehore Mandi Centre, selects a future date, picks an available slot (09:00 - 10:00), selects crop "Wheat", and enters quantity "500 kg".
   - **API Triggered:** `POST /api/bookings` with `{ farmer_id, slot_id }`.
   - **Verification:** Slot capacity decremented by 1. Unique token `TKN-XXXX` issued. In-app notification generated: _"Your slot has been booked successfully. Your token number is TKN-XXXX."_
   - **Status:** **PASS** (Automated: `backend.test.js` Test 5).

3. **Queue Tracking & Arrival Check-In:**
   - **Action:** Farmer arrives at the mandi gate and taps _"I have arrived"_.
   - **API Triggered:** `PATCH /api/bookings/:id/arrive`.
   - **Verification:** Booking status advances from `booked` to `waiting`. Queue position calculated via `peopleAhead()` updates live display.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 4).

4. **Booking Cancellation (Emergency Case):**
   - **Action:** For an unserved appointment, farmer clicks _"Cancel booking"_.
   - **API Triggered:** `PATCH /api/bookings/:id/cancel`.
   - **Verification:** Booking status marked `cancelled`. Slot capacity in `slots` table atomically incremented by 1, releasing the slot for other farmers.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 5).

5. **Publishing Produce on the Private Marketplace:**
   - **Action:** Farmer switches to `/my-listings` and clicks _"Add Produce"_. Publishes 100 quintals of "Sharbati Gold Wheat" at ₹2,600/quintal (MOQ 5 quintals).
   - **API Triggered:** `POST /api/marketplace/listings`.
   - **Verification:** Database stores `total_quantity = 100`, `available_quantity = 100`, `reserved_quantity = 0`, `status = 'active'`. Farmer's private phone number is excluded from public search views.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 2).

6. **Price Negotiation & Counteroffer Submission:**
   - **Action:** Farmer receives an incoming offer from Buyer A at ₹2,400/quintal. Farmer counters at ₹2,500/quintal with note: _"Best price for Grade A grain."_
   - **API Triggered:** `POST /api/marketplace/requests/:id/counter`.
   - **Verification:** Status transitions to `farmer_countered`. History logged in `negotiation_history`. Single-active-request rule prevents duplicate bid spam.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 2).

7. **Order Fulfillment & Payment Confirmation:**
   - **Action:** Upon buyer acceptance, 20 quintals are atomically reserved (`available: 80, reserved: 20`). Farmer dispatches produce (`in_transit`), delivers (`delivered`), and records cash settlement at the mandi gate (`paid_at_counter`).
   - **API Triggered:** `PATCH /api/marketplace/orders/:id/payment-status`.
   - **Verification:** Audit fields `payment_confirmed_by`, `payment_confirmed_at`, and `payment_reference` recorded immutably.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 2).

8. **Enterprise Quotation Submission:**
   - **Action:** Farmer navigates to `/enterprise`, views bulk demand for Soybean from Enterprise A, and submits quotation: 200 MT at ₹44,500/MT.
   - **API Triggered:** `POST /api/enterprise/requirements/:id/quote`.
   - **Verification:** Quotation stored in `enterprise_quotations`. Competing enterprises cannot view the quotation.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 3).

---

## 3. Journey 2: The Individual Buyer Experience

### 3.1 Persona & Objectives

- **User:** Aakash Gupta (Buyer A) | Phone: `96XXXXXXXX`
- **Location:** Bhopal, Madhya Pradesh
- **Primary Goal:** Source verified, high-quality organic wheat directly from local farmers at fair prices with transparent delivery tracking.

### 3.2 Execution Steps & Validation

```
[1. Registration] -> [2. Browse & Search] -> [3. Submit Offer] -> [4. Accept & Track] -> [5. Download Receipt]
```

1. **Registration & Access Scope:**
   - **Action:** Registers as `individual_buyer` with city and delivery address.
   - **Verification:** Access to restricted administrative staff desk (`/staff`) returns _"Staff desk only"_. Public marketplace browsing unlocked.
   - **Status:** **PASS** (Automated: `backend.test.js` Test 3).

2. **Produce Discovery & Parameterized Filtering:**
   - **Action:** Navigates to `/marketplace`. Filters by category _"Grains"_, searches _"Sharbati"_, and sorts by _"Price: Low to High"_.
   - **Verification:** SQL query executes with parameterization (`?` placeholders). Results return pagination metadata with zero phone leakage.
   - **Status:** **PASS** (Automated: `security.test.js` Test 6 & 11).

3. **Submitting a Purchase Negotiation Request:**
   - **Action:** Selects Farmer A's Sharbati Wheat. Inputs quantity: 20 quintals, offered price: ₹2,400/quintal.
   - **Verification:** Client attempts to manipulate total to ₹1.00 are overridden; backend authoritatively calculates `20 * 2400 = ₹48,000.00`.
   - **Status:** **PASS** (Automated: `security.test.js` Test 15).

4. **Accepting Farmer's Counteroffer:**
   - **Action:** Reviews counteroffer of ₹2,500/quintal in `/requests`. Clicks _"Accept Offer"_.
   - **Verification:** Row-level lock (`SELECT ... FOR UPDATE`) reserves inventory. Order `ORD-XXXX` created. Status becomes `confirmed`.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 2).

5. **Direct Multilingual Communication:**
   - **Action:** Navigates to `/messages`. Sends message in English to Farmer A. Farmer receives message with accurate Hindi translation.
   - **Verification:** Discrepancy detector confirms commercial terms match original numbers. Original and translated texts stored side-by-side.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 7).

6. **Order Receipt Download:**
   - **Action:** On `/orders`, clicks _"Receipt"_.
   - **Verification:** Browser generates and downloads `Receipt_ORD-XXXX.txt` with itemized prices, totals, and counterparty codes.
   - **Status:** **PASS** (Manual & UI Verification).

7. **Order Cancellation (Pre-dispatch):**
   - **Action:** On eligible confirmed order (Scenario D), buyer clicks _"Cancel Order"_.
   - **Verification:** Status transitions to `cancelled`. Reserved inventory (15 quintals) is atomically restored to active available stock.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 5).

---

## 4. Journey 3: The Enterprise Buyer Experience

### 4.1 Persona & Objectives

- **User:** Pawan Agarwal (Enterprise Buyer A) | Organization: "Madhya Agro Foods Ltd"
- **Business Type:** Food Processing Industry | GST: `23AABCM1234F1Z5`
- **Primary Goal:** Procure 500 Metric Tons of industrial-grade soybean from farmer producer organizations with institutional audit trails and CSV reporting.

### 4.2 Execution Steps & Validation

```
[1. Profile Setup] -> [2. Publish Requirement] -> [3. Review Quotes] -> [4. Accept Quote] -> [5. Export CSV]
```

1. **Enterprise Registration & Organization Profile:**
   - **Action:** Registers as `enterprise_buyer` with company name, business type (`processing`), and GST number.
   - **Verification:** Stored in `enterprise_profiles` with `verification_status = 'pending'`.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 1).

2. **Publishing Bulk Agricultural Demand:**
   - **Action:** Navigates to `/enterprise`, clicks _"Publish Bulk Demand"_. Enters: "Industrial Grade Soybean", 500 MT, target price ₹45,000/MT, specs: "Min 18% oil content, max 10% moisture", delivery location: "Mandideep Industrial Area, Bhopal".
   - **Verification:** Requirement recorded with status `open` and `quotes_count = 0`.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 3).

3. **Evaluating Competitive Farmer Quotations:**
   - **Action:** Enterprise A views incoming quotations:
     - Farmer A: 200 MT at ₹44,500/MT.
     - Farmer B: 300 MT at ₹44,000/MT.
   - **Verification:** Competing Enterprise B attempting to access this endpoint receives `403 Forbidden`. Cross-tenant confidentiality preserved.
   - **Status:** **PASS** (Automated: `security.test.js` Test 22).

4. **Accepting Farmer B's Quotation:**
   - **Action:** Enterprise A accepts Farmer B's quotation.
   - **API Triggered:** `PATCH /api/enterprise/quotations/:id/status` with `{ status: 'accepted' }`.
   - **Verification:** Quotation status updated to `accepted`. Farmer B receives automated in-app notification.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 3).

5. **Institutional Analytics & CSV Data Export:**
   - **Action:** Enterprise A views dashboard analytics (Total Spend, Volume Procured, Active Suppliers) and clicks _"Export CSV"_.
   - **API Triggered:** `GET /api/enterprise/export-orders?format=csv`.
   - **Verification:** Server streams `text/csv` attachment with complete order audit metadata.
   - **Status:** **PASS** (Automated & Component Verification).

---

## 5. Journey 4: The Government Staff & Administrator Experience

### 5.1 Persona & Objectives

- **User:** Vijay Sharma (Staff) & National Portal Administrator (Admin)
- **Primary Goal:** Supervise mandi queue operations, call farmer appointments sequentially, verify produce quality, and maintain platform security.

### 5.2 Execution Steps & Validation

1. **Root Administrator Account Verification:**
   - **Action:** Administrator authenticates using cryptographically hashed credentials.
   - **Verification:** JWT issued with `role: 'admin'`. Diagnostic check `/api/test` accessible exclusively to admin.
   - **Status:** **PASS** (Automated: `security.test.js` Test 4).

2. **Staff Account Provisioning (RBAC Gate):**
   - **Action:** Admin calls `POST /api/auth/provision-staff` to create a new staff account for Sehore Mandi.
   - **Verification:** Public users attempting to call this route receive `403 Forbidden`. Staff account created with `role = 'staff'`.
   - **Status:** **PASS** (Automated: `security.test.js` Test 14).

3. **Operating the Mandi Queue Counter:**
   - **Action:** Staff logs in, navigates to `/staff`. Selects centre "Sehore Grain Mandi".
   - **Verification:** Live stats display "Now Serving", "Waiting", "At Counter", and "Completed".
   - **Status:** **PASS** (Automated: `backend.test.js` Test 2).

4. **Calling Tokens & Advancing Queue Status:**
   - **Action:** Staff clicks _"Serve Next"_.
   - **API Triggered:** `PATCH /api/centres/:id/current-token` and `PATCH /api/bookings/:id/status`.
   - **Verification:** Current serving token advances. Farmer's booking transitions `waiting` → `serving`. Live queue rail reflects update across all connected clients.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 4).

5. **Completing Inspection & Weighbridge Processing:**
   - **Action:** Staff signs off on quality inspection and weighbridge weight; marks booking as `completed`.
   - **Verification:** Booking marked `completed`. Farmer receives notification.
   - **Status:** **PASS** (Automated: `simulation.test.js` Test 4).

---

## 6. Summary of User Journey Verification

| Journey       | Role Evaluated        | Steps Verified                                 | Quality Gate Status |
| ------------- | --------------------- | ---------------------------------------------- | ------------------- |
| **Journey 1** | Hybrid Farmer         | 8 steps (Govt + Private + Enterprise)          | **100% PASSED**     |
| **Journey 2** | Individual Buyer      | 7 steps (Discovery + Negotiation + Orders)     | **100% PASSED**     |
| **Journey 3** | Enterprise Buyer      | 5 steps (Bulk Requisition + Quotations + CSV)  | **100% PASSED**     |
| **Journey 4** | Staff & Administrator | 5 steps (Queue Control + Provisioning + Audit) | **100% PASSED**     |

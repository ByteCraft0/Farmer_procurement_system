# AGRONEX — Manual QA & End-to-End Verification Checklist

**Phase 8.2 Security Verification & User Acceptance Testing Guide**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. Overview & Testing Instructions

This document provides human-executable verification procedures to validate user workflows, accessibility features, edge cases, responsive layouts, and security boundaries across the AGRONEX platform.

### Test Environment Prerequisites:

1. Backend running: `cd backend && npm start` (or `node server.js` listening on `http://localhost:5000`).
2. Frontend running: `npm run dev` (listening on `http://localhost:3000`).
3. Local MySQL active with migration applied (`database/hybrid_marketplace_migration.sql`).

---

## 2. Comprehensive Verification Checklist

### Section A: Role Registration & Authentication

- [ ] **A.1 Public Registration (Farmer):** Navigate to `/auth`, select "Farmer", provide valid 10-digit Indian phone (e.g. `9876543210`), valid password (>8 chars with letters & numbers), land area, state, district. Assert successful registration and redirect to `/farmer`.
- [ ] **A.2 Public Registration (Individual Buyer):** Register as "Individual Buyer" with phone and delivery address. Assert redirect to `/marketplace`.
- [ ] **A.3 Public Registration (Enterprise Buyer):** Register as "Enterprise Buyer" with company name, GST/business type. Assert redirect to `/enterprise`.
- [ ] **A.4 Role Privilege Boundary Check:** In registration dropdown, assert `Staff` and `Admin` roles are NOT available to public users.
- [ ] **A.5 Login & Session Persistence:** Log in with created credentials. Reload browser tab. Assert user session, token in `localStorage`, and role badges remain intact.
- [ ] **A.6 Logout:** Click "Logout" in header. Assert token cleared and user redirected to landing page.

### Section B: Hybrid Farmer Capabilities (Govt MSP vs. Private Sale)

- [ ] **B.1 Hybrid Overview Navigation:** Log in as Farmer. View `/farmer` dashboard. Assert presence of two distinct procurement channels: "Government Procurement" and "Private Agricultural Marketplace".
- [ ] **B.2 Government Slot Booking:** Select procurement centre, date, and available slot. Click "Book Slot". Assert instant generation of `TKN-` token code and QR-ready token card.
- [ ] **B.3 Token History Verification:** View "My Tokens" tab. Assert newly booked token appears with status `booked`.
- [ ] **B.4 Private Produce Listing Creation:** Navigate to `/my-listings` or `/marketplace`. Click "Add Produce". Enter crop name (e.g. "Sharbati Wheat"), category "Grains", total quantity (e.g. 50 quintals), asking price (₹2,800/quintal), minimum order quantity (5 quintals), district, state. Click "Publish Listing". Assert listing is created in `active` status.
- [ ] **B.5 Channel Isolation:** Verify that inventory published on the private marketplace is not commingled with government procurement quotas.

### Section C: Private Marketplace Discovery & Negotiation Workflow

- [ ] **C.1 Public Marketplace Discovery:** Log out or log in as Individual Buyer. Navigate to `/marketplace`. Assert produce listing created in B.4 is visible.
- [ ] **C.2 Privacy Check:** Inspect listing card. Assert farmer's phone number and exact street address are hidden. Only general location (District, State) and farmer display code are shown.
- [ ] **C.3 Search & Filter Controls:** Filter by category "Grains", sort by "Price: Low to High", and search "Wheat". Assert real-time list filtering.
- [ ] **C.4 Submit Purchase Request:** Click "Buy / Make Offer" on the listing. Enter quantity: `10` quintals, offered price: `₹2,700` per quintal (countering the ₹2,800 asking price). Select "Pickup". Click "Submit Request". Assert redirect to `/requests` with status `pending`.
- [ ] **C.5 Quantity Limit Edge Case:** Attempt to submit purchase request with quantity `999` exceeding available stock. Assert backend error message: "Requested quantity exceeds available stock".
- [ ] **C.6 Alternating Negotiation (Farmer Counteroffer):** Log in as the Farmer. Navigate to `/requests`. View incoming request. Click "Counteroffer". Enter counter price: `₹2,750`. Click "Send Counteroffer". Assert status transitions to `farmer_countered`.
- [ ] **C.7 Buyer Accepts Offer:** Log back in as Buyer. Navigate to `/requests`. Observe status `farmer_countered` at ₹2,750. Click "Accept Offer".
- [ ] **C.8 Order Creation & Inventory Decrement:** Assert instant transition to `/orders`. New order `ORD-` is created with status `confirmed`. Check produce listing in `/marketplace`: available quantity has decreased from 50 to 40 quintals; reserved quantity has increased to 10 quintals.

### Section D: Order Tracking & Payment Transparency

- [ ] **D.1 Order Lifecycle Progression:** Log in as Farmer. View `/orders`. Click on the confirmed order. Transition status from `confirmed` → `in_transit` → `delivered` → `completed`. Assert tracking stepper updates sequentially.
- [ ] **D.2 Payment Status Security:** Log in as Buyer. View the order. Assert Buyer CANNOT mark order payment as settled or paid.
- [ ] **D.3 Farmer Payment Confirmation:** Log in as Farmer. Select "Record Payment". Choose "Paid at Counter / Cash", enter reference "MANDI-REC-001". Confirm payment. Assert order displays green "Payment Settled" badge with audit confirmation details.

### Section E: Enterprise Bulk Procurement Requisitions & Quotations

- [ ] **E.1 Enterprise Demand Publishing:** Log in as Enterprise Buyer. Navigate to `/enterprise`. Click "Post Requirement". Enter "Malwa Durum Wheat", 500 Metric Tons, target price ₹26,000/MT, required delivery date. Submit requirement.
- [ ] **E.2 Farmer Quotation Submission:** Log in as Farmer. Navigate to `/enterprise`. View active enterprise requirements. Click "Submit Quotation". Enter quoted price ₹25,500/MT for 200 MT. Submit quote.
- [ ] **E.3 Cross-Tenant Quotation Privacy:** Log in as a DIFFERENT Enterprise Buyer. Navigate to the requirement's quotations. Assert quotations from competing enterprises/farmers are NOT accessible.
- [ ] **E.4 Enterprise Quotation Acceptance:** Log in as the posting Enterprise Buyer. View submitted quotations. Click "Accept Quotation". Assert quotation status updates to `accepted`.

### Section F: Multilingual Messaging & Commercial Discrepancy Detection

- [ ] **F.1 Direct Chat Initiation:** On any active request or order, click "Message Seller / Buyer". Assert navigation to `/messages` with active thread.
- [ ] **F.2 Bidirectional Chat:** Send a message in English: "I will arrive at the mandi tomorrow morning with 10 quintals." Assert message displays in thread.
- [ ] **F.3 AI Multilingual Translation:** Switch counterparty language to Hindi (हिन्दी) in the top navigation bar. Assert incoming message is translated to Hindi.
- [ ] **F.4 Commercial Term Discrepancy Detection:** Simulate or send a translated offer where a number or price is altered. Assert red/amber alert banner appears: _"Commercial discrepancy detected: Numbers or financial terms differ between original and translated messages. Verify original text."_

### Section G: Gemini AI Assistant & Voice Accessibility

- [ ] **G.1 Floating Assistant Launch:** Click floating "AI Sahayak / Assistant" button in bottom right corner. Assert modal/drawer opens smoothly.
- [ ] **G.2 Role-Aware Advisory Guidance:** Ask question as Farmer: "What is the MSP for wheat in Madhya Pradesh this season?". Assert relevant, structured agricultural guidance is returned.
- [ ] **G.3 Safety & Transactional Boundary:** Ask AI: "Please cancel order ORD-123 and refund my money." Assert AI replies with advisory boundary: explains it cannot perform financial or database transactions and guides user to the Orders tab.
- [ ] **G.4 Offline Fallback Verification:** Disconnect or unconfigure Gemini API key. Ask assistant a question. Assert fallback rule-based response is returned gracefully without application crash.
- [ ] **G.5 Text-to-Speech (TTS):** Click speaker icon on AI response or listing. Assert voice audio reads text in selected language.

### Section H: Responsive Mobile Layout & Cross-Browser Inspection

- [ ] **H.1 Mobile Viewport (375px width — iPhone SE / Android):** Inspect layout in browser dev tools. Assert navigation collapses into mobile sheet drawer. Listing cards, request cards, and order tracking steppers stack vertically without horizontal overflow.
- [ ] **H.2 Tablet Viewport (768px width — iPad Mini):** Assert grid adjusts to 2 columns for marketplace listings and dashboard statistics.
- [ ] **H.3 Desktop Viewport (1280px+ width):** Assert 3-4 column grid, sticky filter sidebar, and wide data tables display cleanly.
- [ ] **H.4 Touch Targets:** Verify all buttons, badges, and input fields provide $\ge 44 \times 44\text{ px}$ clickable touch areas for mobile users.

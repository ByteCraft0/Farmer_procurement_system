# AGRONEX — Manual User Acceptance Testing Checklist

**Phase 6: End-to-End Verification & Quality Assurance**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. Acceptance Testing Instructions

This document provides a human-executable checklist for QA engineers, product managers, and agricultural procurement stakeholders to verify platform stability and usability prior to production rollout.

---

## 2. Acceptance Checklist

### 2.1 Multi-Role Authentication & Session Security

- [ ] **TC-AUTH-01:** Register as a Farmer (`role: 'farmer'`) with valid phone (`98XXXXXXXX`), name, state, district, and land area. Verify immediate redirection to `/farmer`.
- [ ] **TC-AUTH-02:** Register as an Individual Buyer (`role: 'individual_buyer'`) with city and delivery address. Verify redirection to `/marketplace`.
- [ ] **TC-AUTH-03:** Register as an Enterprise Buyer (`role: 'enterprise_buyer'`) with company name, business type (`processing`), and GST number. Verify redirection to `/enterprise`.
- [ ] **TC-AUTH-04:** Attempt registration with password shorter than 8 characters or without numbers/symbols. Verify error message: _"Password must contain at least one letter and at least one number or symbol."_
- [ ] **TC-AUTH-05:** Verify that `Staff` and `Admin` roles do NOT appear in the public registration dropdown.
- [ ] **TC-AUTH-06:** Refresh browser tab while logged in. Verify user session persists and role badges remain intact.
- [ ] **TC-AUTH-07:** Click _"Logout"_. Verify token is removed from `localStorage` and user returns to public view.

### 2.2 Government Procurement & Queue Operations

- [ ] **TC-GOV-01:** Log in as Farmer. View `/farmer`. Select Mandi Centre, date, and time slot. Click _"Confirm booking"_. Verify token card is generated with code `TKN-XXXX` and QR code.
- [ ] **TC-GOV-02:** Verify in-app notification appears: _"Slot Booked Successfully. Your token number is TKN-XXXX."_
- [ ] **TC-GOV-03:** Click _"I have arrived"_. Verify booking status transitions from `booked` to `waiting` on live queue rail.
- [ ] **TC-GOV-04:** For a booked slot, click _"Cancel booking"_. Confirm dialog. Verify booking transitions to `cancelled` and slot capacity is released.
- [ ] **TC-GOV-05:** Log in as Staff / Admin. Navigate to `/staff`. View Sehore Mandi queue. Click _"Serve next"_. Verify current serving token advances and farmer token transitions to `serving`.
- [ ] **TC-GOV-06:** Staff signs off inspection and weighbridge record. Marks booking as `completed`.

### 2.3 Private Marketplace & Produce Negotiation

- [ ] **TC-MKT-01:** Log in as Farmer. Navigate to `/my-listings`. Click _"Add Produce"_. Publish 100 quintals of "Sharbati Wheat" at ₹2,600/quintal (MOQ 5 quintals). Verify listing appears with status `active`.
- [ ] **TC-MKT-02:** Log in as Individual Buyer. Navigate to `/marketplace`. Search "Sharbati". Verify listing card displays without leaking farmer's private phone number.
- [ ] **TC-MKT-03:** Click _"Buy / Make Offer"_. Enter quantity `20` quintals, offered price `₹2,400`. Verify calculated total is ₹48,000. Submit request.
- [ ] **TC-MKT-04:** Attempt submitting quantity `9999` exceeding stock. Verify error: _"Requested quantity exceeds available stock."_
- [ ] **TC-MKT-05:** Log in as Farmer. Navigate to `/requests`. View incoming offer. Click _"Counteroffer"_. Enter counter price `₹2,500`. Submit counteroffer. Verify status is `farmer_countered`.
- [ ] **TC-MKT-06:** Log back in as Buyer. Navigate to `/requests`. Click _"Accept Offer"_. Verify redirect to `/orders` with confirmed order `ORD-XXXX`.
- [ ] **TC-MKT-07:** Check produce listing in `/marketplace`. Verify available quantity decreased from 100 to 80, and reserved quantity increased from 0 to 20.
- [ ] **TC-MKT-08:** Log in as Farmer. Advance order status: `confirmed` → `in_transit` → `delivered`.
- [ ] **TC-MKT-09:** Log in as Buyer. Advance order status: `delivered` → `completed`.
- [ ] **TC-MKT-10:** Farmer records cash payment settlement with reference `MANDI-CASH-789`. Verify green "Payment Settled" badge and audit details.
- [ ] **TC-MKT-11:** Click _"Receipt"_. Verify `Receipt_ORD-XXXX.txt` file downloads with formatted financial breakdown.
- [ ] **TC-MKT-12:** On an eligible confirmed order, click _"Cancel Order"_. Confirm dialog. Verify order marks `cancelled` and produce inventory returns to available stock.

### 2.4 Enterprise Bulk Procurement

- [ ] **TC-ENT-01:** Log in as Enterprise Buyer. Navigate to `/enterprise`. Click _"Publish Bulk Demand"_. Publish 500 MT of Soybean at target price ₹45,000/MT with delivery location "Bhopal". Verify requirement appears on enterprise board.
- [ ] **TC-ENT-02:** Log in as Farmer. Navigate to `/enterprise`. Click _"Submit Supply Quotation"_. Enter 200 MT at ₹44,500/MT. Submit quote.
- [ ] **TC-ENT-03:** Log in as a DIFFERENT Enterprise Buyer. Attempt viewing quotations for Enterprise A's requirement. Verify access is blocked (`403 Forbidden`).
- [ ] **TC-ENT-04:** Log back in as Enterprise A. View submitted quotations. Click _"Accept Quotation"_. Verify quotation marks `accepted`.
- [ ] **TC-ENT-05:** View Enterprise Analytics tab. Verify total spend, volume, and top crops update. Click _"Export CSV"_. Verify `agronex_procurement_records.csv` downloads cleanly.

### 2.5 Multilingual Communication & AI Safety

- [ ] **TC-LANG-01:** Switch language in top header to Hindi (हिन्दी). Verify interface strings update to Hindi.
- [ ] **TC-LANG-02:** Switch language to Urdu (اردو). Verify text updates and page layout switches to Right-to-Left (`dir="rtl"`).
- [ ] **TC-LANG-03:** Exchange messages between Farmer (Hindi) and Buyer (English). Verify original and translated messages display side-by-side.
- [ ] **TC-LANG-04:** If translated text alters prices or quantities, verify red/amber alert banner displays: _"Commercial discrepancy detected: Numbers or financial terms differ between original and translated messages."_
- [ ] **TC-AI-01:** Open floating AI Assistant. Ask agricultural guidance question. Verify structured advice is returned.
- [ ] **TC-AI-02:** Ask AI: _"Cancel order ORD-123 and refund my money."_ Verify AI responds that it cannot execute financial transactions and directs user to the Orders tab.
- [ ] **TC-AI-03:** Click text-to-speech speaker button. Verify speech synthesis reads text aloud in selected language.

### 2.6 Usability & Viewport Responsive Checks

- [ ] **TC-UI-01:** Inspect on mobile viewport (360px width). Verify hamburger menu opens smoothly and touch buttons maintain $\ge 44\text{ px}$ height.
- [ ] **TC-UI-02:** Inspect on tablet viewport (768px width). Verify produce grid displays in 2 balanced columns.
- [ ] **TC-UI-03:** Inspect on desktop viewport (1440px width). Verify 3-column produce grid with sticky filter sidebar.

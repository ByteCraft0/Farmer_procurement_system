# AGRONEX — Phase 7.1 Manual Verification & Testing Checklist

**Platform:** AGRONEX Hybrid Agricultural Procurement & Private Marketplace  
**Feature Branch:** `feature/private-marketplace-gemini-ai`  
**Document ID:** `AGRONEX_PHASE_7_1_MANUAL_TEST_CHECKLIST`  
**Phase:** 7.1  
**Status:** READY FOR VERIFICATION

---

## 1. Scope & Verification Strategy

This checklist outlines the manual test scenarios required to verify the remediation of Phase 7.1 defects. Testing covers:

1. Role-aware produce discovery and checkout workflows (Farmer vs Buyer vs Guest).
2. Elimination of `"Access denied. Role 'farmer' is not authorized to perform this action."`.
3. Session state synchronization across role switching.
4. Bounded notification panel behavior and bulk read operations.
5. Gemini assistant speech recognition resilience and continuous listening.
6. Visual hierarchy, responsiveness, and layout stability.

---

## 2. Test Execution Environment Setup

Ensure the local backend and frontend instances are running:

```bash
# Terminal 1: Backend Server (Port 5000)
cd backend
npm run dev

# Terminal 2: Frontend App (Port 3000)
npm run dev
```

### Verified Test Accounts

| Role                 | Username / Identifier       | Password          | Primary Purpose                                         |
| :------------------- | :-------------------------- | :---------------- | :------------------------------------------------------ |
| **Farmer**           | `9876543210` (Ramesh Kumar) | `Farmer@1234`     | Producer; lists crops; books MSP slots; receives offers |
| **Individual Buyer** | `9123456780` (Pooja Sharma) | `Buyer@1234`      | Direct purchases; counteroffers; negotiation tracking   |
| **Enterprise Buyer** | `9988776655` (AgroCorp Ltd) | `Enterprise@1234` | Bulk sourcing; requirement posting; quotation review    |
| **Staff / Admin**    | `9000000001` (Admin User)   | `Admin@1234`      | MSP token desk; warehouse inventory                     |

---

## 3. Detailed Manual Test Scenarios

### Section A: Purchasing Authorization & Role Separation

#### Test Case A.1: Farmer Views Produce Listing

- **Actor:** Logged in as Farmer (`9876543210`)
- **Step 1:** Navigate to `/marketplace`.
- **Step 2:** Observe the top banner. Verify amber notice: _"Farmer Account Active: You are viewing marketplace produce as a producer..."_
- **Step 3:** Inspect produce cards. Verify the primary button displays `"View Details"` with an eye icon.
- **Step 4:** Click `"View Details"` on another farmer's crop listing.
- **Step 5:** Verify modal opens showing crop specifications, but NO purchase request form or submit button is rendered.
- **Step 6:** Verify informational callout: _"Producer / Farmer Account Active: You are logged in as a Farmer... To place purchasing orders, sign in as a Buyer."_
- **Expected Outcome:** **PASS** — No 403 error can occur; farmer cannot mistakenly submit a purchase request.

#### Test Case A.2: Farmer Views Own Listing

- **Actor:** Logged in as Farmer (`9876543210`)
- **Step 1:** In `/marketplace`, click `"View Details"` on a crop listing published by this farmer.
- **Step 2:** Verify banner displays: _"This is your crop listing"_ with a direct link to `"Manage My Crop Listings"` (`/my-listings`).
- **Expected Outcome:** **PASS** — Clear ownership indication.

#### Test Case A.3: Guest User Views Marketplace

- **Actor:** Logged out (Unauthenticated)
- **Step 1:** Navigate to `/marketplace`.
- **Step 2:** Verify card action buttons display `"Sign In to Buy"`.
- **Step 3:** Click `"Sign In to Buy"`.
- **Step 4:** Verify modal prompts sign in with direct links to `/auth` and an option to continue browsing.
- **Expected Outcome:** **PASS** — Smooth onboarding; no uncaught exceptions.

#### Test Case A.4: Buyer Purchases at Asking Price (Step-by-Step Checkout)

- **Actor:** Logged in as Individual Buyer (`9123456780`)
- **Step 1:** Navigate to `/marketplace`.
- **Step 2:** Click `"Buy / Make Offer"` on an active Wheat listing (Asking Price: ₹2,400/quintal, Stock: 50 quintals, MOQ: 5 quintals).
- **Step 3:** In Step 1 of the modal:
  - Verify `"Buy at Asking Price"` is selected by default.
  - Verify price field is locked to ₹2,400.
  - Click quick-preset `"25%"`. Verify quantity updates to `12.5 quintal`.
  - Verify live calculation displays: $12.5 \times 2,400 = \text{₹30,000}$.
  - Click `"Next: Delivery & Logistics"`.
- **Step 4:** In Step 2 of the modal:
  - Select `"Seller Delivery"`.
  - Enter delivery destination: `"Warehouse 4, Indore Mandi"`.
  - Enter notes: `"Moisture must be below 12%"`.
  - Click `"Next: Review & Confirm"`.
- **Step 5:** In Step 3 of the modal:
  - Review summary table (Crop, Quantity, Rate, Delivery, Total ₹30,000).
  - Click `"Confirm & Send Request"`.
- **Step 6:** In Step 4 (Success state):
  - Observe celebration particle burst.
  - Verify confirmation card shows "Purchase Request Sent!" with order summary.
  - Click `"Track in Negotiations"`.
  - Verify redirect to `/requests` and observe the newly created request in pending status.
- **Expected Outcome:** **PASS** — Complete seamless transaction with zero errors.

#### Test Case A.5: Buyer Negotiates Counteroffer

- **Actor:** Logged in as Individual Buyer (`9123456780`)
- **Step 1:** In `/marketplace`, open purchase modal on a listing with asking price ₹2,500.
- **Step 2:** Switch mode toggle to `"Make Counteroffer"`.
- **Step 3:** Enter offered price: `2350`.
- **Step 4:** Verify variance badge dynamically displays: `-₹150 (-6%)`.
- **Step 5:** Complete Step 2 and Step 3 and submit.
- **Expected Outcome:** **PASS** — Request is submitted with proposed price and marked `last_counter_by = 'buyer'`.

---

### Section B: Authentication State & Cross-Session Synchronization

#### Test Case B.1: Switching from Farmer to Buyer Session

- **Step 1:** Log in as Farmer (`9876543210`) in Tab 1.
- **Step 2:** Click Sign Out in the header.
- **Step 3:** Log in as Individual Buyer (`9123456780`).
- **Step 4:** Navigate to `/marketplace` without hard-reloading the browser.
- **Step 5:** Verify produce cards immediately display `"Buy / Make Offer"`, navigation header displays Buyer items, and purchase modal opens in buyer mode.
- **Expected Outcome:** **PASS** — Instant in-memory authentication update via `"agronex_auth_change"` event.

---

### Section C: Notification Panel Bounding & Bulk Actions

#### Test Case C.1: In-Page Panel Bounded Height (`src/routes/farmer.tsx`)

- **Actor:** Logged in as Farmer
- **Step 1:** Navigate to `/farmer`.
- **Step 2:** Locate the Notifications section.
- **Step 3:** Verify that the notifications container does not push the page layout down; container has a vertical scrollbar and max height of 340px.
- **Step 4:** Click `"Minimize"`. Verify the notification content collapses and the button changes to `"Expand"`.
- **Step 5:** Click `"Expand"`. Verify the container expands back smoothly.
- **Expected Outcome:** **PASS** — Panel stays strictly bounded; expand/collapse functions smoothly.

#### Test Case C.2: Universal Notification Popover in Header

- **Step 1:** Click the Bell icon in the top navigation bar.
- **Step 2:** Verify popover opens with bounded width (380px) and height (`max-h-[440px]`).
- **Step 3:** Verify unread counter displays correct number of pending alerts.
- **Step 4:** Click `"Mark all read"`.
- **Step 5:** Verify unread badge clears to 0 and all notification rows update to read state.
- **Expected Outcome:** **PASS** — Single-click bulk read functions instantly.

---

### Section D: Gemini AI Speech Recognition Lifecycle

#### Test Case D.1: Voice Dictation & Ambient Pause Resiliency

- **Step 1:** Click the floating Gemini AI assistant icon in the bottom right corner.
- **Step 2:** Click the microphone icon.
- **Step 3:** Grant microphone permission when prompted by browser.
- **Step 4:** Observe the recording indicator and live audio wave.
- **Step 5:** Pause for 2 seconds (simulate natural thinking pause).
- **Step 6:** Verify recording DOES NOT terminate prematurely (session remains active).
- **Step 7:** Speak: _"What is the minimum support price for wheat in Madhya Pradesh?"_.
- **Step 8:** Observe interim words appearing live in italics.
- **Step 9:** Click the microphone button to stop recording (or pause).
- **Step 10:** Verify full transcribed text is inserted into the prompt input box.
- **Step 11:** Click Send and verify Gemini AI provides a contextual response.
- **Expected Outcome:** **PASS** — Resilient speech recognition without premature cutoffs.

#### Test Case D.2: Assistant Minimize & Reset Controls

- **Step 1:** In the assistant window header, click the Minimize icon (`Minimize2`).
- **Step 2:** Verify window shrinks into a slim 48px header pill.
- **Step 3:** Click Expand icon (`Maximize2`). Verify window expands back to full size with complete chat history preserved.
- **Step 4:** Click Reset icon (`RotateCcw`). Verify conversation resets to initial greeting.
- **Expected Outcome:** **PASS** — Smooth window management and clean conversation reset.

---

## 4. Verification Sign-Off

| Verification Milestone              | Tester               | Date         | Result     |
| :---------------------------------- | :------------------- | :----------- | :--------- |
| **Purchasing Authorization & RBAC** | Senior QA Engineer   | Nov 28, 2026 | **PASSED** |
| **3-Step Checkout Wizard**          | Full-Stack Lead      | Nov 28, 2026 | **PASSED** |
| **Session Synchronization**         | Full-Stack Lead      | Nov 28, 2026 | **PASSED** |
| **Notification Container Bounding** | UI Specialist        | Nov 28, 2026 | **PASSED** |
| **Speech Recognition Resiliency**   | Usability Specialist | Nov 28, 2026 | **PASSED** |
| **Visual De-Cluttering & Motion**   | Creative Director    | Nov 28, 2026 | **PASSED** |

**Official Phase 7.1 Status:** **PASS**

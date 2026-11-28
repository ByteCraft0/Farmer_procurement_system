# AGRONEX — Phase 7.3 Manual Verification & Quality Checklist

**Document ID:** AGRONEX-MANUAL-CHECKLIST-7-3  
**Date:** 2026-11-28  
**Purpose:** Step-by-step human verification checklist for quality assurance, product acceptance, and stakeholder sign-off.  

---

## 1. Visual Design & Theme Verification

- [ ] **Botanical Green Background Check:** Verify that the main canvas displays the soothing sage-green background (`#D2DFCC`) and card surfaces display `#E3EBDD`. No stark pure white (`#FFFFFF`) or harsh black surfaces should dominate the view.
- [ ] **Typography & Heading Sizes:** Verify that headings are appropriately sized (H1 at ~24-32px) with Inter/Manrope legibility. Confirm the removal of the condensed Anton poster font.
- [ ] **Authentic Vector Visual Assets:**
  - [ ] Public homepage hero banner displays `/images/hero/agricultural-landscape.svg`.
  - [ ] Farmer dashboard displays `/images/dashboard/farmer-field-banner.svg`.
  - [ ] Marketplace produce cards display representative category illustrations (`wheat-harvest.svg`, `paddy-rice.svg`, `pulses-chana.svg`, `oilseeds-mustard.svg`, `vegetables-fresh.svg`).
  - [ ] Sign-in page displays split-screen `/images/auth/farm-sunset.svg`.

---

## 2. Live Token Desk & Queue Verification

- [ ] **No Text Overlap in Live Token Desk:**
  - [ ] Navigate to Homepage (`/`) and view Section 3: Live Procurement Queue Monitor.
  - [ ] Verify that long centre names and district text are strictly contained and do not collide with or overlap the serving token number.
  - [ ] Verify the table headers: *Centre*, *District*, *Waiting*, *Serving Token*, *Status*.
  - [ ] Test the Expand / Collapse toggle button.
  - [ ] Verify that 3-day cycle reset information displays `Asia/Kolkata` timezone time.
- [ ] **Dedicated Queue Page (`/queue`):**
  - [ ] Verify that all procurement centres across districts render in clean Botanical Green cards.
  - [ ] Test district filter dropdown and text search.

---

## 3. Modular Deep Forest Navigation Verification

- [ ] **Sidebar Desktop Behavior (≥ 1024px):**
  - [ ] Verify that the left sidebar displays in Deep Forest green (`#203E2C`).
  - [ ] Click the collapse toggle button at the bottom of the sidebar. Verify width reduces from 256px to 72px icon mode.
  - [ ] Refresh the browser. Verify the sidebar remains collapsed (localStorage persistence).
  - [ ] Click expand. Verify width returns to 256px.
- [ ] **Role-Aware Navigation:**
  - [ ] Log in as Farmer (`9876543210` / `password123`). Confirm links: *Dashboard, My Listings, Marketplace, Queue Desk, Negotiations, Orders, Messages*.
  - [ ] Log in as Enterprise Buyer (`9876543212` / `password123`). Confirm links: *Sourcing Hub, Marketplace, Negotiations, Orders, Messages*.
  - [ ] Log in as Individual Buyer (`9876543211` / `password123`). Confirm links: *Marketplace, Negotiations, Orders, Messages*.
  - [ ] Log in as Staff (`9876543213` / `password123`). Confirm links: *Staff Desk, Queue Monitor, Messages*.
- [ ] **Mobile Drawer (< 1024px):**
  - [ ] Resize viewport to mobile (< 1024px). Confirm hamburger menu button appears in the top ribbon.
  - [ ] Click hamburger. Confirm deep forest drawer slides in smoothly from the left.
  - [ ] Click anywhere on the backdrop to dismiss the drawer.

---

## 4. Multi-Language Reactive Localization Verification

- [ ] **Universal Header Language Selector:**
  - [ ] Select **हिन्दी (Hindi)**: Verify that page titles, service cards, button labels, statuses, and form fields immediately update to Hindi without refreshing the page.
  - [ ] Select **ਪੰਜਾਬੀ (Punjabi)**: Verify instant update across all components.
  - [ ] Select **मराठी (Marathi)**: Verify instant update across all components.
  - [ ] Select **বাংলা (Bengali)**: Verify instant update across all components.
  - [ ] Select **ગુજરાતી (Gujarati)**: Verify instant update across all components.
  - [ ] Select **தமிழ் (Tamil)**: Verify instant update across all components.
  - [ ] Select **తెలుగు (Telugu)**: Verify instant update across all components.
  - [ ] Select **ಕನ್ನಡ (Kannada)**: Verify instant update across all components.
  - [ ] Select **മലയാളം (Malayalam)**: Verify instant update across all components.
  - [ ] Select **اردو (Urdu)**: Verify instant update across all components.
  - [ ] Select **English**: Verify instant return to English labels.

---

## 5. End-to-End Procurement Workflows

- [ ] **Farmer Crop Listing Creation:**
  - [ ] Navigate to `/my-listings` and click `+ Publish Crop Listing`.
  - [ ] Enter crop details with valid 6-digit PIN code (e.g. `141001`). Verify listing publishes successfully.
- [ ] **Buyer Produce Discovery & 3-Step Purchase:**
  - [ ] Navigate to `/marketplace` as an Individual Buyer.
  - [ ] Click `Buy / Make Offer` on a crop listing.
  - [ ] Step 1: Select Quantity & Price. Verify live calculated total.
  - [ ] Step 2: Select Delivery Method & enter delivery address.
  - [ ] Step 3: Review commercial terms and confirm.
  - [ ] Step 4: Confirm celebration burst and purchase request creation.
- [ ] **Trade Negotiation & Counteroffer:**
  - [ ] As Farmer, navigate to `/requests`. Review incoming request.
  - [ ] Submit counteroffer or accept offer to generate verified order.
- [ ] **Order Fulfillment & Receipt:**
  - [ ] Navigate to `/orders`. Move order from `confirmed` → `in_transit` → `delivered` → `completed`.
  - [ ] Download official procurement receipt (`Receipt_<number>.txt`).
- [ ] **Gemini Voice AI Assistant:**
  - [ ] Click floating Gemini AI assistant button.
  - [ ] Test continuous microphone listening and text-to-speech voice playback.

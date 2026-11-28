# AGRONEX — Purchase Flow Verification & Role Authorization Architecture

**Platform:** AGRONEX Hybrid Agricultural Procurement & Private Marketplace  
**Feature Branch:** `feature/private-marketplace-gemini-ai`  
**Document ID:** `AGRONEX_PURCHASE_FLOW_VERIFICATION`  
**Phase:** 7.1  
**Status:** VERIFIED & PASSING

---

## 1. Overview & Problem Definition

During user acceptance testing, initiating a direct agricultural purchase request triggered a fatal authorization error:

```
"Access denied. Role 'farmer' is not authorized to perform this action."
```

Additionally, users reported that the purchasing process was confusing, lacked clear choice between purchasing at the producer's asking price versus negotiating, provided insufficient financial breakdown, and failed to differentiate between seller and buyer identities.

This document details the architectural corrections, role-based interaction boundaries, the newly implemented 3-step checkout workflow, and verification results across all user roles.

---

## 2. Role-Based Access Control (RBAC) Architecture

### 2.1 Domain Model & User Roles

AGRONEX defines four primary operational roles with distinct responsibilities:

| Role Identifier    | System Identity                | Marketplace Capability                                | Purchasing Capability                           |
| :----------------- | :----------------------------- | :---------------------------------------------------- | :---------------------------------------------- |
| `farmer`           | Agricultural Producer / Seller | Publish harvest listings; accept/counter buyer offers | **Prohibited from purchasing** (Seller profile) |
| `individual_buyer` | Retail / Mandi Buyer           | Browse crop listings                                  | **Authorized to purchase & negotiate**          |
| `enterprise_buyer` | Food Processor / Exporter      | Post bulk sourcing requirements                       | **Authorized to purchase & negotiate**          |
| `staff` / `admin`  | Government Procurement Officer | Oversee MSP token desks & warehouse inventory         | **Administrative audit only**                   |

### 2.2 Backend Authorization Verification

In `backend/routes/marketplaceRoutes.js`, the purchase request endpoint enforces strict role validation:

```javascript
router.post(
  "/requests",
  authenticateToken,
  authorizeRoles("individual_buyer", "enterprise_buyer"),
  async (req, res) => {
    // Transactional request creation and stock verification
  },
);
```

When an account with `role = "farmer"` invoked `POST /api/marketplace/requests`, the `authorizeRoles` middleware intercepted the request and legitimately rejected it with HTTP 403 Forbidden:

```json
{
  "error": "Access denied. Role 'farmer' is not authorized to perform this action."
}
```

### 2.3 Frontend Presentation Logic Overhaul

In `src/routes/marketplace.tsx`, produce card action buttons now evaluate the active user role dynamically:

```typescript
const isFarmer = user?.role === "farmer";
const isBuyer = user?.role === "individual_buyer" || user?.role === "enterprise_buyer";
const isGuest = !user;
```

#### Produce Card Actions:

1. **For Farmers (`isFarmer === true`):**
   - Button renders: `"View Details"` with `<Eye className="size-3.5" />`.
   - Clicking opens an informational modal displaying complete crop specifications without order submission controls.
   - If the listing belongs to another farmer, a clear amber notification is displayed:
     > _"Producer / Farmer Account Active: You are logged in as a Farmer. On AGRONEX, farmers sell their produce and manage incoming buyer counteroffers. To place purchasing orders, you must be logged in with an Individual Buyer or Enterprise Buyer account."_
   - Includes a quick-action link to switch accounts or view their own listings.
   - If the listing belongs to the farmer themselves (`user.farmer_record_id === item.farmer_id`), an alert states: _"This is your crop listing. You can manage pricing and stock in My Listings."_
2. **For Guests (`isGuest === true`):**
   - Button renders: `"Sign In to Buy"`.
   - Clicking opens an informative modal prompting the user to create a free buyer account or sign in, with a direct link to `/auth?mode=login&returnTo=/marketplace`.
3. **For Buyers (`isBuyer === true`):**
   - Button renders: `"Buy / Make Offer"` with primary amber styling (`bg-grain text-ink`).
   - Clicking opens the streamlined 3-step purchasing drawer.

---

## 3. Streamlined 3-Step Purchasing Workflow

The purchasing process in `src/routes/marketplace.tsx` has been redesigned into an intuitive, compact dialog wizard:

```mermaid
flowchart TD
    A[Browse Marketplace] --> B[Click 'Buy / Make Offer']
    B --> C[Step 1: Choose Strategy & Quantity]
    C -->|Option A: Buy at Asking Price| D[Lock Asking Price + Compute Total]
    C -->|Option B: Negotiate| E[Input Counteroffer Rate + Percentage Delta]
    D --> F[Step 2: Delivery & Terms]
    E --> F
    F -->|Farmgate Pickup| G[Pickup Details]
    F -->|Seller Delivery| H[Destination Address Input]
    G --> I[Step 3: Review & Summary Verification]
    H --> I
    I --> J[Submit Purchase Request to Backend]
    J --> K[Step 4: Celebration & Next Action Hub]
    K --> L[Track in Negotiations / Message Farmer / Browse More]
```

### Step 1: Purchase Strategy & Quantity Selection

- **Strategy Selection:**
  - **Mode 1: "Buy at Asking Price" (Fast Track):** Automatically locks unit price to the farmer's asking price (`asking_price`). Displays green "Fastest Confirmation" badge.
  - **Mode 2: "Make Counteroffer" (Negotiate):** Enables custom unit price input. Dynamically computes the variance against the asking price (e.g., `-₹5 (-10%)` or `+₹2 (+4%)`).
- **Quantity Validation:**
  - Enforces minimum order quantity (`min_order_quantity`) and checks against total available inventory (`available_quantity`).
  - **Quick Preset Buttons:** `MOQ`, `25%`, `50%`, `Max Stock` for rapid calculation.
- **Financial Total Formula:**
  $$\text{Calculated Total} = \text{Requested Quantity} \times \text{Offered Price}$$
  Rendered in bold Indian currency format (e.g., `₹1,25,000`).

### Step 2: Delivery Method & Operational Notes

- **Delivery Preferences:**
  - **Farmgate Pickup:** Buyer assumes logistics from the farmer's local district (`location_district`, `location_state`).
  - **Seller Delivery:** Requires buyer destination address input (e.g., _"Warehouse 4, APMC Yard, Indore"_).
- **Buyer Notes / Quality Terms:** Optional field for specifying moisture standards, weighing protocols, or delivery deadlines.

### Step 3: Review & Confirmation

- Clear summary card displaying all terms: Crop name, Quality Grade, Farmer Code, Quantity, Unit Rate, Delivery Method, and Total Financial Commitment.
- Explicit agreement notice stating that submission transmits an official offer to the farmer.
- Reassuring submit button: `"Confirm & Send Request"` with loading spinner.

### Step 4: Celebration & Action Hub

- Triggers custom particle celebration burst (`triggerCelebrationBurst()`).
- Displays confirmation details with immediate navigation choices:
  1. `"Track in Negotiations"` $\to$ `/requests`
  2. `"Message Farmer Directly"` $\to$ `/messages`
  3. `"Browse More Crops"` $\to$ Closes modal and refreshes listings.

---

## 4. Verification & Validation Matrix

| Scenario                                     | Tested Identity                     | Target Listing                                | Expected UI / Backend Behavior                                                                                                                               | Verified Result |
| :------------------------------------------- | :---------------------------------- | :-------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------- |
| **Farmer views own listing**                 | Farmer (`TEST_FARMER_1`)            | Own Wheat listing                             | Card shows `"View Details"`; modal displays _"This is your crop listing"_ banner; no submit button.                                                          | **PASS**        |
| **Farmer views other farmer listing**        | Farmer (`TEST_FARMER_1`)            | Gram listing (`TEST_FARMER_2`)                | Card shows `"View Details"`; modal displays _"Producer Account Active — Direct purchasing is available for Buyers"_; submission blocked.                     | **PASS**        |
| **Guest user views listing**                 | Unauthenticated                     | Any crop listing                              | Card shows `"Sign In to Buy"`; modal prompts authentication with link to `/auth`.                                                                            | **PASS**        |
| **Individual Buyer buys at asking price**    | Individual Buyer (`TEST_BUYER_IND`) | Paddy listing (10 quintals @ ₹2,200)          | Opens Step 1 with asking price locked; calculates ₹22,000; Step 2 delivery; Step 3 submission creates `REQ-xxxx` with HTTP 201; Step 4 displays celebration. | **PASS**        |
| **Individual Buyer negotiates counteroffer** | Individual Buyer (`TEST_BUYER_IND`) | Wheat listing (Asking ₹2,500, counter ₹2,400) | Step 1 counter mode shows `-₹100 (-4%)`; total computed as ₹24,000; request created with `last_counter_by = 'buyer'`.                                        | **PASS**        |
| **Enterprise Buyer bulk order**              | Enterprise Buyer (`TEST_BUYER_ENT`) | Mustard listing (100 quintals)                | Correctly validates MOQ; creates enterprise purchase offer with full delivery specs.                                                                         | **PASS**        |
| **Quantity below MOQ**                       | Individual Buyer                    | Listing with MOQ = 5                          | Inputting quantity = 3 displays error: _"Minimum order quantity is 5 quintal"_; step transition blocked.                                                     | **PASS**        |
| **Quantity exceeds stock**                   | Individual Buyer                    | Available stock = 50                          | Inputting quantity = 60 displays error: _"Quantity exceeds available stock"_; step transition blocked.                                                       | **PASS**        |

---

## 5. Conclusion

The purchasing flow overhaul resolves the role-authorization defect at both the UI presentation layer and the client state machine level while preserving backend security invariants. Farmers are clearly guided to selling workflows, and buyers benefit from a predictable, transparent, and structured checkout experience.

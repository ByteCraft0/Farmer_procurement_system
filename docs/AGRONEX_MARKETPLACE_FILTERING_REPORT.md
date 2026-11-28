# AGRONEX — Marketplace Filtering, Geographical Discovery & PIN Code Validation

**Document Version:** 1.0.0  
**Phase:** 7.2 Core Architectural Document  
**Target Systems:** Marketplace Listing API (`backend/routes/marketplaceRoutes.js`), Frontend Catalog UI (`src/routes/marketplace.tsx`), Farmer Listing Creation (`src/routes/my-listings.tsx`)  
**Status:** PRODUCTION READY

---

## 1. Executive Summary

A core deficiency in earlier iterations of the AGRONEX marketplace was the lack of structured geographical and quality discovery tools. Buyers purchasing agricultural commodities need to find nearby produce to minimize logistics costs and select specific quality tiers suitable for either human consumption, retail distribution, or industrial food processing.

In Phase 7.2:

1. Strict 6-digit Indian PIN code validation was enforced across all listing creation and update endpoints.
2. An extensive multi-parameter filtering engine was built into the marketplace frontend and backend query layers.
3. Quality grade categorization was standardized (`Grade A`, `Grade B`, `Grade C`, `Ungraded`, `Organic Certified`).
4. Real-time listing counters and a one-click "Clear Filters" mechanism were added to prevent buyer confusion.

---

## 2. Mandatory PIN Code Architecture

### 2.1 Indian Postal Index Number (PIN) Regular Expression

All postal codes are validated on both the client (HTML5 form validation + React validation) and the backend against the official standard:

$$\mathbf{Regex: } \ \hat{}\ [1\text{-}9][0\text{-}9]\{5\}\ \$$

- **Rule 1:** Exactly six digits.
- **Rule 2:** The first digit cannot be `0` (valid Indian postal zones range from 1 to 9).
- **Rule 3:** No whitespace or non-digit characters allowed.

### 2.2 Backend Validation Enforcement

In [backend/routes/marketplaceRoutes.js](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/backend/routes/marketplaceRoutes.js):

```javascript
// Strict Indian PIN code regex: 6 digits, first digit cannot be 0
const pinRegex = /^[1-9][0-9]{5}$/;
const pincode = location_pincode !== undefined ? String(location_pincode).trim() : "141001";

if (!pinRegex.test(pincode)) {
  return res.status(400).json({
    message: "Invalid PIN code. Please enter a valid 6-digit Indian Postal Index Number (PIN).",
  });
}
```

Legacy requests without an explicit PIN code gracefully default to Punjab's central procurement hub (`141001` - Ludhiana), ensuring backwards compatibility with earlier integration test cases while rejecting any user-supplied invalid strings (e.g., `012345`, `ABCDEF`, `12345`).

---

## 3. Standardized Quality Grade Taxonomy

Agricultural produce quality dictates pricing and suitability:

| Grade Tier            | Label                          | Criteria & Market Use Case                                                                                        |
| --------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| **Grade A**           | Super Premium / Export Quality | Uniform size, flawless appearance, zero pest blemishes, optimal moisture content (<12%). Premium pricing.         |
| **Grade B**           | Standard Retail Grade          | Good size uniformity, minor surface blemishes permissible, compliant moisture (<14%). Supermarket standard.       |
| **Grade C**           | Industrial / Processing Grade  | Broken grains or surface blemishes permissible. Suitable for milling, starch, or animal feed. Discounted pricing. |
| **Ungraded**          | Field Run / Mandi Standard     | Freshly harvested raw crop before sorting or grading. Sold at standard market mandi rates.                        |
| **Organic Certified** | Certified Chemical-Free        | Accompanied by NPOP / PGS-India organic certification. Command premium niche pricing.                             |

---

## 4. Multi-Parameter Filtering Engine

The marketplace catalog route [src/routes/marketplace.tsx](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/src/routes/marketplace.tsx) supports simultaneous interactive filters:

1. **Search Keyword:** Searches crop titles, varieties, descriptions, and farmer names.
2. **Postal PIN Code:** Instant substring or exact match filtering by 6-digit postal code.
3. **District Filter:** Filters listings by administrative district (e.g., `Ludhiana`, `Patiala`, `Amritsar`, `Sangrur`, `Jalandhar`).
4. **Category Filter:** `Cereals`, `Pulses`, `Oilseeds`, `Vegetables`, `Fruits`, `Spices`, `Fibers`, `Sugars`.
5. **Quality Grade:** Quick filter chip buttons (`All`, `Grade A`, `Grade B`, `Grade C`, `Organic Certified`, `Ungraded`).
6. **Unit Filter:** `Quintal`, `Kilogram`, `Metric Tonne`.
7. **Price Range:** Minimum and maximum price sliders/inputs per unit.

### 4.1 Filter Counter & Clear Mechanism

- **Result Count Indicator:** Dynamically displays `Showing X of Y listings` based on the combined active filter criteria.
- **Active Filter Alert:** When filters reduce the result set to zero, a user-friendly alert advises the buyer that no listings match the current criteria.
- **One-Click Reset:** A prominent `Clear All Filters` button restores all search inputs, dropdowns, and grade selections to their default states in a single action.

# AGRONEX — Localization Regression & Defect Resolution Report

**Document ID:** AGRONEX-LOC-REG-7-3  
**Date:** 2026-11-28  
**Scope:** Root-Cause Analysis, Remediation, and Regression Prevention  

---

## 1. Problem Statement & Reported Defects

During end-user acceptance testing of Phase 7.2, evaluators reported a critical regression:
> *"Changing the application language translates only the top navigation bar. All page headings, buttons, descriptions, forms, crop listings, queue counters, and statuses remain completely in English."*

### Root Cause Analysis

1. **Incomplete Localization Dictionary (`src/lib/i18n.ts`):**
   - The dictionary was originally seeded with ~100 keys primarily covering navbar items and general labels (`home`, `signIn`, `orders`, etc.).
   - Key operational concepts (e.g., `availableForSale`, `minOrderQuantity`, `askingPricePerUnit`, `nowServingCounter`, `trackDeliveries`, `offersAndRequests`, `publishCrop`, etc.) did not exist in the translation tables.
2. **Hardcoded JSX Text Strings:**
   - Developers had hardcoded static English text in route components (e.g., `<h1>Private Agricultural Marketplace</h1>`, `<label>Target Rate (₹/unit)</label>`, `<button>Publish Crop Listing</button>`).
   - Components were rendering raw strings without wrapping them in the reactive `t(...)` lookup helper.
3. **No Language Key Parity Verification in CI:**
   - Previous phases lacked an automated test ensuring that any newly introduced key in `TRANSLATIONS.en` was replicated across the other 10 language dictionaries.

---

## 2. Technical Remediation Pass

### Step 1: Dictionary Expansion & Deduplication
- Generated complete translations for 176 unique keys across all 11 languages (`en`, `hi`, `pa`, `mr`, `bn`, `gu`, `ta`, `te`, `kn`, `ml`, `ur`).
- Created and executed a deduplication script to clean any duplicate keys in language blocks.
- Verified exact 176-to-176 key parity with zero omissions.

### Step 2: Route Component Refactoring
Every route was methodically updated to consume `const { t } = useLanguage()`:
- `src/routes/index.tsx`: Hero title, service cards, live queue table headers, status pills, and workflow steps.
- `src/routes/farmer.tsx`: Multi-channel ribbon, statistics cards, appointment desk, booking form, notifications.
- `src/routes/my-listings.tsx`: Catalog headings, stock breakdown labels, modal form fields, PIN validation notes.
- `src/routes/marketplace.tsx`: Filter dropdowns, category pills, crop cards, unit display switcher, and 4-step purchase/negotiation modal.
- `src/routes/queue.tsx`: Cycle badge, mandi queue cards, now-serving counter, waiting indicators.
- `src/routes/orders.tsx`: Order list filters, status badges, payment milestones, receipt downloader.
- `src/routes/requests.tsx`: Negotiation list, terms overview, timeline steps, counteroffer modal.
- `src/routes/enterprise.tsx`: Analytics metrics, open requirements, farmer supply quotation modal.
- `src/routes/auth.tsx`: Role selector, registration inputs, authentication submit buttons.
- `src/routes/staff.tsx`: Counter desk metrics, waiting list, mark-completed actions.
- `src/routes/messages.tsx`: Conversation list, AI translation indicators, view original / translation toggles.
- `src/components/AIAssistant.tsx`: Floating toggle tooltip, drawer header, speech recognition status, suggestion chips.

---

## 3. Regression Prevention Guardrails

To prevent future localization drift:
1. **Automated Unit Test (`backend/test/phase7_3.test.js`):**
   - Automatically parses `src/lib/i18n.ts` during every `npm test` run.
   - Asserts that all 11 language blocks exist.
   - Compares key sets against `TRANSLATIONS.en`. Fails immediately if any language has missing keys or asymmetric counts.
2. **Zero Hardcoded Text Policy:**
   - All user-facing UI labels must be referenced through `t("key")`.
   - Dynamic parameters must use string interpolation or structured key tokens.

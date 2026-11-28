# 🌾 AGRONEX — Hybrid Agricultural Procurement Platform & Gemini AI

### Next-Generation Agricultural Commerce: Government MSP Procurement & Direct Private Marketplace with Multilingual Gemini AI

**AGRONEX** is a comprehensive, production-grade hybrid agricultural procurement platform. It unifies two critical supply-chain channels into a single cohesive ecosystem:

1. **Government Procurement Channel:** Traditional MSP-backed grain procurement centre slot booking, real-time token queues, and arrival management.
2. **Private Agricultural Marketplace Channel:** Direct farmer-to-buyer transactions supporting both **small-quantity retail buyers** and **large-scale enterprise bulk procurement** with direct counteroffer negotiations and atomic inventory locks.

The platform is supercharged by **Google Gemini AI**, delivering a role-aware multilingual assistant, AI-assisted listing generation, purchase request summarization, automated real-time cross-language buyer-farmer chat, and hands-free voice accessibility (Speech-to-Text and Text-to-Speech) across **11 major Indian languages**.

---

## 🏛️ Hybrid Procurement Architecture

```text
                                 ┌────────────────────────────────────────────────────────┐
                                 │                   AGRONEX ECOSYSTEM                    │
                                 └──────────────────────────┬─────────────────────────────┘
                                                            │
                                  ┌─────────────────────────┴────────────────────────┐
                                  │                                                  │
                                  ▼                                                  ▼
                   ┌──────────────────────────────┐                   ┌──────────────────────────────┐
                   │    GOVERNMENT PROCUREMENT    │                   │     PRIVATE MARKETPLACE      │
                   │           CHANNEL            │                   │           CHANNEL            │
                   ├──────────────────────────────┤                   ├──────────────────────────────┤
                   │ • MSP Slot Booking           │                   │ • Direct Crop Listings       │
                   │ • Centre Queue Tokens        │                   │ • Small & Enterprise Orders  │
                   │ • Real-time Wait Estimation  │                   │ • Counteroffer Negotiation   │
                   │ • Official Staff Dashboard   │                   │ • Atomic Inventory Locks     │
                   └──────────────┬───────────────┘                   └──────────────┬───────────────┘
                                  │                                                  │
                                  └─────────────────────────┬────────────────────────┘
                                                            │
                                                            ▼
                                  ┌──────────────────────────────────────────────────┐
                                  │           FARMER SINGLE SIGN-ON ACCOUNT          │
                                  │ Participate in Both Channels Without Conflict    │
                                  └─────────────────────────┬────────────────────────┘
                                                            │
                                  ┌─────────────────────────┴────────────────────────┐
                                  ▼                                                  ▼
                   ┌──────────────────────────────┐                   ┌──────────────────────────────┐
                   │       GOOGLE GEMINI AI       │                   │    MULTILINGUAL & VOICE      │
                   │          SUBSYSTEM           │                   │        ACCESSIBILITY         │
                   ├──────────────────────────────┤                   ├──────────────────────────────┤
                   │ • Official @google/genai SDK │                   │ • 11 Indian Languages        │
                   │ • Role-Aware Floating Copilot│                   │ • In-Chat Auto Translation   │
                   │ • Prompt Injection Defense   │                   │ • "View Original" & Retry    │
                   │ • Rate-Limited & Token-Safe  │                   │ • Web Speech STT Voice Input │
                   │ • Offline Fallback Engine    │                   │ • Text-to-Speech Read Aloud  │
                   └──────────────────────────────┘                   └──────────────────────────────┘
```

---

## 👥 Supported User Roles

AGRONEX implements strict server-side Role-Based Access Control (RBAC) across five user categories:

| Role                    | Role Identifier    | Capabilities & Dashboards                                                                                                                                                                                                                                                  |
| :---------------------- | :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Farmer**              | `farmer`           | Book govt procurement centre slots; track queue tokens; publish crop listings; manage inventory (available vs reserved); review buyer offers; submit counteroffers; view enterprise bulk demands and submit price quotations; chat in native language with AI translation. |
| **Government Official** | `staff` / `admin`  | Manage procurement centre queues; call next tokens; inspect booking schedules; verify farmer identities and record produce arrival status.                                                                                                                                 |
| **Individual Buyer**    | `individual_buyer` | Simplified consumer registration; browse, filter, and search produce listings; submit purchase requests for retail quantities; negotiate prices; track order status and payment confirmations.                                                                             |
| **Enterprise Buyer**    | `enterprise_buyer` | Commercial profile (GSTIN, company name, business type); publish volume crop requirements; receive and evaluate farmer quotations; manage multi-vendor orders; download CSV/JSON procurement reports; 1-click repeat procurement.                                          |
| **Administrator**       | `admin`            | Overall platform governance, user management, and centre configuration.                                                                                                                                                                                                    |

---

## 🚀 Key Feature Modules

### 1. Government MSP Procurement (Preserved & Enhanced)

- Complete preservation of the existing slot booking system at local agricultural procurement centres.
- Daily sequential token generation (`A-001`, `A-002`, etc.) per centre.
- Live queue tracking with estimated wait times and in-app status updates.
- Staff dashboard for calling next tokens and marking arrivals.

### 2. Private Agricultural Marketplace

- Direct farmer-to-buyer crop listing engine:
  - Crop name, category (grains, pulses, oilseeds, vegetables, fruits, spices, commercial).
  - Total quantity, measurement unit (quintal, kg, ton, crates), asking price (₹).
  - Minimum Order Quantity (MOQ) preventing unwanted micro-orders for bulk farmers.
  - Quality grade, harvest date, location (district/state), delivery preferences (pickup/delivery).
  - Produce photographs and descriptions.
- **Farmer Privacy Protection:** Exact residential addresses and personal phone numbers are never publicly exposed. Buyers communicate through the secured platform messaging engine.
- Responsive search, multi-criteria filtering (category, price range, quantity, location), and pagination.

### 3. Direct Negotiation & Atomic Order Engine

- Complete multi-turn purchase request workflow:
  1. Buyer discovers listing and submits a purchase request with proposed quantity, price, and delivery preference.
  2. Farmer receives request and can **Accept**, **Reject**, or submit a **Counteroffer** (revised price, revised quantity, terms).
  3. Buyer can accept the farmer's counteroffer or propose revisions.
  4. Once agreed, acceptance triggers an **atomic database transaction (`SELECT ... FOR UPDATE`)**:
     - Automatically verifies inventory availability.
     - Moves ordered quantity from `available_quantity` to `reserved_quantity`.
     - Generates a cryptographically tracked Order (`ORD-YYYYMMDD-XXXX`).
     - Prevents duplicate sales, overselling, and race conditions between concurrent buyers.
- Comprehensive order lifecycle tracking: `confirmed` ➔ `processing` ➔ `in_transit` ➔ `delivered` (or `cancelled`).
- Transparent payment state tracking (`unpaid`, `pending_verification`, `paid_online`, `paid_at_delivery`, `paid_at_counter`).

### 4. Enterprise Sourcing & Bulk Procurement

- Dedicated enterprise dashboard for commercial agribusinesses, millers, and exporters:
  - **Publish Bulk Requirements:** Post specific demand requirements (crop, required quantity, target price, quality specs, delivery location).
  - **Farmer Quotation Engine:** Farmers view corporate requirements and submit competitive quotations with available supply and price.
  - **Procurement Analytics:** Track total capital spent, total metric volume procured, active purchase orders, and top crops breakdown.
  - **Data Export:** Export order history in standard CSV and JSON formats for enterprise ERP ingestion.
  - **1-Click Repeat Orders:** Instantly re-order identical specifications from trusted supplier farmers.

### 5. Multilingual Communication & In-Chat Translation

- Native support for **11 Indian languages**:
  - **Hindi (हिंदी)**, **English**, **Punjabi (ਪੰਜਾਬੀ)**, **Marathi (मराठी)**, **Bengali (বাংলা)**, **Gujarati (ગુજરાતી)**, **Tamil (தமிழ்)**, **Telugu (తెలుగు)**, **Kannada (ಕನ್ನಡ)**, **Malayalam (മലയാളം)**, and **Urdu (اردو)**.
- **Persistent Language Selector:** Easily switch languages from the header navigation; user language preference is saved in local storage and synced to user database profiles.
- **Bilingual & Multilingual Chat:**
  - Automatic language detection of inbound messages.
  - Automatic translation into the recipient's preferred language using Gemini AI.
  - **View Original Toggle:** Inspect raw message text to ensure full fidelity.
  - **Manual Translation Retry:** Re-translate dynamic messages on demand.
  - **Preservation of Commercial Terms:** Numerical quantities, currency symbols (₹), units, and prices are strictly preserved across translations.

### 6. Voice Accessibility (Speech-to-Text & Text-to-Speech)

- Built-in microphone integration using the browser's Web Speech API.
- Hands-free voice typing for AI assistant queries and buyer-farmer chat messages.
- Clear visual recording pulse indicator and permission controls.
- Text-to-Speech voice playback (speaker icon) to read AI responses aloud in the selected language.
- Graceful text fallback for older devices or non-supported browsers.

### 7. Google Gemini AI Integration

- Powered by the official Google Gen AI SDK (`@google/genai` v3.6.1).
- **Backend-Only Security:** Credentials reside exclusively in `backend/.env`. Never leaked in frontend bundles or Git.
- **Role-Aware Floating Copilot:** Contextual intelligence tailored to whether the user is a Farmer, Individual Buyer, Enterprise Buyer, or Government Official.
- **AI Listing Generator:** Generates professional agricultural produce descriptions highlighting grade, freshness, and culinary/commercial uses.
- **AI Negotiation Summarizer:** One-click executive summary of complex negotiation counteroffers and payment terms.
- **Prompt Injection Resistance:** System prompts enforce strict neutrality, forbid hallucinated MSP or live market prices, prevent unauthorized transaction execution, and reject jailbreak attempts.
- **Offline / Quota-Exhausted Fallback Engine:** If the Gemini API key is missing or quota is exhausted, a built-in rule-based knowledge engine answers platform navigation, MSP rules, and negotiation FAQs without crashing or degrading core procurement operations.

---

## 🛠️ Technology Stack

| Layer            | Technologies                                                                                               |
| :--------------- | :--------------------------------------------------------------------------------------------------------- |
| **Frontend**     | React 19, TypeScript, Vite, TanStack Router, TanStack Query, Tailwind CSS, Lucide Icons, Sonner            |
| **Backend**      | Node.js (v20+), Express.js, `@google/genai` (v3.6.1), `mysql2/promise`, `bcryptjs`, `jsonwebtoken`, `cors` |
| **Database**     | MySQL 8.0+ (InnoDB with foreign keys, transactions, row-level locks, and UTF-8 multibyte support)          |
| **Voice & i18n** | Web Speech API (SpeechRecognition & SpeechSynthesis), Custom 11-Language Dictionary Engine                 |
| **Testing**      | Node.js built-in test runner (`node:test`, `node:assert`) with live database integration tests             |

---

## ⚙️ Local Setup Guide

### Prerequisites

- **Node.js** (v20.x or higher) & **npm**
- **MySQL Server** (v8.0 or higher) running locally or remotely

---

### Step 1: Clone Repository & Switch to Feature Branch

```bash
git clone https://github.com/ByteCraft0/Farmer_procurement_system.git
cd Farmer_procurement_system
git checkout feature/private-marketplace-gemini-ai
```

---

### Step 2: Install Dependencies

Install root (frontend) dependencies:

```bash
npm install
```

Install backend dependencies:

```bash
cd backend
npm install
cd ..
```

---

### Step 3: Database Setup & Migration

1. Create the MySQL database:

```sql
CREATE DATABASE IF NOT EXISTS fpms_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. Execute the base schema:

```bash
# If using MySQL CLI on Windows/Linux:
mysql -u <db_user> -p<db_password> fpms_db < database/schema.sql
```

3. Execute the hybrid marketplace and private procurement migration:

```bash
mysql -u <db_user> -p<db_password> fpms_db < database/hybrid_marketplace_migration.sql
```

> **Note on Non-Destructive Migrations:** `database/hybrid_marketplace_migration.sql` preserves all existing farmer accounts, government centres, slots, and bookings while safely expanding roles and creating tables for listings, requests, orders, enterprise procurement, conversations, and messages.

---

### Step 4: Configure Backend Environment Variables

Create or update `backend/.env` (a safe template is provided in `backend/.env.example` and `.env.example`):

```ini
# Database Connection
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=1234
DB_PASSWORD=1234
DB_NAME=fpms_db

# Backend Server Configuration
PORT=5000
JWT_SECRET=agronex_super_secure_jwt_secret_key_2026_production

# Google Gemini AI Configuration
# Get your API key from https://aistudio.google.com/
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

#### 🔑 Configuring Google Gemini AI Locally

1. Visit [Google AI Studio](https://aistudio.google.com/) and generate a free API key.
2. Paste the key into `GEMINI_API_KEY` in `backend/.env`.
3. Set `GEMINI_MODEL=gemini-2.5-flash` (or `gemini-1.5-pro` / `gemini-2.0-flash`).
4. **Offline / Fallback Verification:** If `GEMINI_API_KEY` is left blank, the application will automatically engage the built-in rule-based offline assistant. All marketplace, negotiation, and government slot booking functions remain 100% operational.

---

### Step 5: Run Automated Integration Tests

Execute the automated test suite directly against the live database:

```bash
# From project root:
npm test

# Or directly within backend:
cd backend && npm test
```

The test runner will verify all 14 end-to-end integration flows:

- `✔ 1. Root & Health Check`
- `✔ 2. Existing Government Procurement: Centres and Slots`
- `✔ 3. Registration & RBAC: Farmer, Individual Buyer, Enterprise Buyer`
- `✔ 4. Authentication Login & Profile Retrieval`
- `✔ 5. Hybrid Capability: Farmer books Government Procurement slot & gets token`
- `✔ 6. Private Marketplace: Same Farmer creates crop listing`
- `✔ 7. Marketplace Discovery & Search with Pagination`
- `✔ 8. Buyer Submits Purchase Request`
- `✔ 9. Farmer Submits Counteroffer`
- `✔ 10. Buyer Accepts Offer -> Atomic Order Creation & Inventory Reservation`
- `✔ 11. Order Tracking and Status Updates`
- `✔ 12. Enterprise Bulk Requirements & Farmer Quotations`
- `✔ 13. Multilingual Messaging between Farmer and Buyer`
- `✔ 14. Gemini AI Assistant: Role-aware responses & fallback resilience`

---

### Step 6: Start the Development Servers

1. Start the Express backend:

```bash
cd backend
npm start
# Runs at http://localhost:5000
```

2. In a separate terminal, start the Vite frontend:

```bash
npm run dev
# Accessible at http://localhost:8080 (or port indicated in console)
```

---

## 🔒 Security & Data Privacy

1. **Strict Server-Side RBAC:** Authorization checks are performed on every endpoint via `authenticateToken` and `authorizeRoles(...)` middleware. No endpoints rely solely on frontend guards.
2. **Atomic Inventory Isolation:** When an offer is accepted, row-level `FOR UPDATE` locks verify stock and update available and reserved amounts atomically, preventing concurrency race conditions.
3. **Farmer Privacy:** The public marketplace displays produce details, quality grade, and general district/state, but omits private mobile numbers and residential addresses.
4. **AI Prompt Injection Defense:** All user prompts sent to Gemini are sanitized, token-budgeted, and framed by strict behavioral guardrails prohibiting hallucinated market rates or unauthorized order modification.
5. **No Secret Leaks:** Frontend bundles and Git commits contain zero API keys or backend database credentials.

---

## 📄 License & Attribution

Developed for the **AgroNex Agricultural Procurement Initiative**. Built with React, Node.js, MySQL, and Google Gemini AI.

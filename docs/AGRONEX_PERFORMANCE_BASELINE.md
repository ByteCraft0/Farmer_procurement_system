# AGRONEX — Performance Baseline & Scalability Report

**Phase 8.2 Security Verification & Performance Engineering Analysis**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. Executive Summary

This report establishes the baseline performance profile of the **AGRONEX Hybrid Procurement Platform** across backend REST endpoints, database query execution, concurrent transaction throughput, connection pool saturation, and frontend production bundle distribution.

The platform demonstrates sub-50ms API response latencies on standard queries, sub-150ms roundtrip execution for atomic multi-table transactional locking, and zero query degradation under indexed pagination.

---

## 2. API Endpoint Latency Profiling

Measurements captured during local integration and security test runs on Node.js v22.13.1, MySQL 8.0 (`127.0.0.1:3306`), and Express.js REST backend.

| Endpoint & Operation                               | HTTP Method | Workload Type                               | Average Latency | Target Threshold | Performance Status       |
| -------------------------------------------------- | ----------- | ------------------------------------------- | --------------- | ---------------- | ------------------------ |
| `/api` (Root Health Check)                         | `GET`       | In-memory Ping                              | **34.6 ms**     | < 100 ms         | **Optimal**              |
| `/api/marketplace/listings` (Search with filters)  | `GET`       | Indexed DB Read & Count                     | **3.6 ms**      | < 50 ms          | **Optimal**              |
| `/api/queue/centres` & `/slots`                    | `GET`       | Relational Join Read                        | **49.5 ms**     | < 100 ms         | **Optimal**              |
| `/api/auth/register` (Multi-role Onboarding)       | `POST`      | `bcrypt` (10 rounds) Hash + Insert          | **199.9 ms**    | < 300 ms         | **Optimal** (CPU-bound)  |
| `/api/auth/login` (Credential Verification)        | `POST`      | `bcrypt` Compare + JWT Sign                 | **58.1 ms**     | < 150 ms         | **Optimal**              |
| `/api/queue/book` (Govt Slot Booking)              | `POST`      | DB Transaction + Capacity Decrement         | **30.6 ms**     | < 100 ms         | **Optimal**              |
| `/api/marketplace/listings` (Publish Produce)      | `POST`      | Validation + Insert                         | **46.3 ms**     | < 100 ms         | **Optimal**              |
| `/api/marketplace/requests` (Negotiation Request)  | `POST`      | Row Lock + Total Calculation                | **15.1 ms**     | < 50 ms          | **Optimal**              |
| `/api/marketplace/requests/:id/accept`             | `POST`      | Multi-table Transaction + Row Lock          | **32.5 ms**     | < 100 ms         | **Optimal**              |
| `/api/enterprise/requirements` & Quotations        | `POST`      | Bulk Requisition & Quote Inserts            | **51.9 ms**     | < 100 ms         | **Optimal**              |
| `/api/messages/send` (Chat + Discrepancy Check)    | `POST`      | Regex Token Analysis + DB Insert            | **30.4 ms**     | < 80 ms          | **Optimal**              |
| Concurrency Race (`Promise.all` 2 parallel orders) | `POST`      | Dual `SELECT ... FOR UPDATE` Row Contention | **120.1 ms**    | < 250 ms         | **Optimal** (Serialized) |

---

## 3. Database Indexing & Query Execution Optimization

All high-cardinality foreign keys, search predicates, and status filter columns are indexed via composite indexes defined in `database/hybrid_marketplace_migration.sql`:

### 3.1 Index Coverage Matrix:

- **Produce Listings (`crop_listings`):**
  - `idx_crop_listings_farmer (farmer_id)` — Speeds up farmer's "My Listings" dashboard.
  - `idx_crop_listings_status (status)` — Isolates active listings from archived/draft records.
  - `idx_crop_listings_search (crop_name, category, location_state)` — Accelerates multi-parameter marketplace discovery queries.
- **Negotiation Requests (`purchase_requests`):**
  - `idx_purchase_requests_listing (listing_id)` — Enables rapid lookup of pending offers on a crop.
  - `idx_purchase_requests_buyer (buyer_id)` — Optimizes buyer's active requests dashboard.
  - `idx_purchase_requests_farmer (farmer_id)` — Fast filtering for farmer's incoming requests.
  - `idx_purchase_requests_status (status)` — Indexes state machine queries.
- **Orders (`orders`):**
  - `idx_orders_listing (listing_id)` — Links orders to originating produce.
  - `idx_orders_buyer (buyer_id)` — Scopes buyer purchase history.
  - `idx_orders_farmer (farmer_id)` — Scopes farmer sales history.
  - `idx_orders_status (status)` — Speeds up order tracking tab filters.
- **Multilingual Messaging (`messages`):**
  - `idx_messages_conversation (sender_id, recipient_id, created_at)` — Guarantees $O(\log N)$ chronologically sorted conversation retrieval.
- **Enterprise Requisitions (`enterprise_requirements`, `enterprise_quotations`):**
  - `idx_enterprise_requirements_enterprise (enterprise_id)` — Tenant isolation.
  - `idx_enterprise_quotations_req (requirement_id)` — Quotation grouping.

### 3.2 Pagination Architecture:

Listing discovery and enterprise requirements employ server-side pagination:

```sql
SELECT cl.*, f.farmer_id AS farmer_code, u.name AS farmer_name
FROM crop_listings cl
JOIN farmers f ON cl.farmer_id = f.id
JOIN users u ON f.user_id = u.id
WHERE cl.status = 'active' AND ...
ORDER BY cl.created_at DESC
LIMIT ? OFFSET ?;
```

Combined with a lightweight `COUNT(*)` query executing over indexed columns, pagination payload remains constant (< 20KB per page) regardless of total table rows.

---

## 4. Connection Pool Configuration & Saturation Limits

Database connections are managed using `mysql2/promise` connection pooling in `backend/db.js`:

```javascript
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "fpms_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});
```

- **`connectionLimit: 10`**: Balances database memory allocation with Node.js async event loop concurrency.
- **`waitForConnections: true`**: Automatically queues requests during traffic spikes rather than dropping incoming transactions.
- **`queueLimit: 0`**: Prevents premature query rejection under burst load; express request timeouts (30s) act as the safety backstop.

---

## 5. Frontend Production Build & Bundle Metrics

The frontend was compiled with Vite v8.1.5 and TanStack Start:

- **Client Build Time:** 924 ms
- **SSR Server Build Time:** 514 ms
- **Nitro Deployment Worker Build Time:** 317 ms

### Asset Size Distribution:

| Asset / Chunk             | Uncompressed Size | Gzipped Size  | Purpose / Route                            |
| ------------------------- | ----------------- | ------------- | ------------------------------------------ |
| `styles-BJGzvjRz.css`     | 95.98 kB          | **15.88 kB**  | Global Tailwind CSS & Design System        |
| `index-Df5YdiIs.js`       | 319.98 kB         | **100.49 kB** | Core React, TanStack Query, Router Runtime |
| `useLanguage-DLb9dPH-.js` | 103.00 kB         | **31.97 kB**  | Multilingual Dictionary & Voice Engine     |
| `AppShell-CEXUUr6G.js`    | 29.94 kB          | **8.18 kB**   | Top Navigation, Drawer, Role Badges        |
| `enterprise-DnHrR3yy.js`  | 21.46 kB          | **4.93 kB**   | Enterprise Requisition & Quote UI          |
| `marketplace-DHNeweSc.js` | 16.45 kB          | **4.47 kB**   | Public Marketplace Discovery & Filters     |
| `requests-pjK8UMtW.js`    | 16.17 kB          | **4.46 kB**   | Counteroffer & Negotiation Workflow        |
| `my-listings-1p5rSXwE.js` | 14.61 kB          | **3.85 kB**   | Farmer Produce Management                  |
| `farmer-BI0u6nq7.js`      | 13.43 kB          | **3.75 kB**   | Hybrid Farmer Dashboard                    |
| `messages-D9hqSwvM.js`    | 10.95 kB          | **3.77 kB**   | Real-time Multilingual Chat UI             |
| `orders-B4444PpG.js`      | 9.85 kB           | **3.03 kB**   | Order Tracking & Payment Audit UI          |
| `staff-D_K19Odj.js`       | 6.34 kB           | **2.13 kB**   | Mandi Queue & Weighbridge UI               |

**Total Initial Gzipped JS Load:** ~150 kB (Well within Google Core Web Vitals recommended budgets for 3G/4G rural mobile connections).

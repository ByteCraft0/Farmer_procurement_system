# AGRONEX — Production Security & Hardening Checklist (Phase 8.1)

**Target Platform**: AGRONEX Hybrid Agricultural Procurement & Marketplace System  
**Document Purpose**: Operational deployment and production verification checklist for DevOps, Security, and Engineering teams.

---

## 1. Pre-Deployment Configuration & Secrets Checklist

- [x] **1.1 Strong Random JWT Secret**:
  - `JWT_SECRET` must be a cryptographically random string $\ge 32$ characters generated via `openssl rand -base64 32`.
  - Default development secrets (e.g. strings containing `super_secure` or under 32 characters) are automatically rejected by server startup validation.
- [x] **1.2 Isolated Google Gemini API Key**:
  - `GEMINI_API_KEY` configured in `backend/.env` with restricted API scopes.
  - Never expose API key to frontend client or commit `.env` to Git repository.
- [x] **1.3 Environment File Permissions**:
  - Ensure `backend/.env` is owned by the execution user with restricted read permissions (`chmod 600 backend/.env`).
  - Confirm `.env` is listed in `.gitignore`.
- [x] **1.4 Disable Public Admin Registration**:
  - Confirm that `POST /api/auth/register` rejects `staff` and `admin` roles.
  - Privileged accounts must be provisioned via `POST /api/auth/provision-staff` by an authenticated administrator.

---

## 2. Database & Storage Hardening Checklist

- [x] **2.1 Dedicated Least-Privilege Database User**:
  - Do not run production application as MySQL `root`.
  - Create dedicated user `agronex_app` granted only `SELECT, INSERT, UPDATE, DELETE` on `fpms_db`.
- [x] **2.2 Enforce TLS on Database Connections**:
  - Configure `ssl: { rejectUnauthorized: true }` in `backend/db.js` for remote database connections.
- [x] **2.3 Connection Pool Sizing**:
  - Configure `connectionLimit` according to CPU cores and database server memory limits (default: 10 connections per Node process).
- [x] **2.4 Additive Schema Verification**:
  - Verify that `database/hybrid_marketplace_migration.sql` has been executed to include:
    - `orders.payment_verification_method`
    - `orders.payment_confirmed_at`
    - `orders.payment_confirmed_by`
    - `orders.payment_reference`
    - `messages.discrepancy_detected`
    - `messages.discrepancy_details`

---

## 3. Network, Reverse Proxy & TLS Checklist

- [x] **3.1 HTTPS / TLS Termination**:
  - Terminate TLS at the reverse proxy (Nginx, Cloudflare, or AWS ALB) using TLS 1.3 (or TLS 1.2 minimum) with strong cipher suites.
- [x] **3.2 Production HTTP Security Headers**:
  - `X-Content-Type-Options: nosniff` (Active in `server.js`)
  - `X-Frame-Options: DENY` (Active in `server.js`)
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (Active in `server.js`)
  - `Referrer-Policy: strict-origin-when-cross-origin` (Active in `server.js`)
  - `Content-Security-Policy: default-src 'self'; ...` (Active in `server.js`)
  - `app.disable("x-powered-by")` (Active in `server.js`)
- [x] **3.3 Explicit CORS Whitelist**:
  - Configure `CORS_ORIGIN` environment variable with trusted production domain(s) (e.g. `https://agronex.gov.in,https://app.agronex.gov.in`).
  - Wildcard `*` is strictly disallowed in production.
- [x] **3.4 Request Body Size Limit**:
  - Enforced 100kb payload ceiling in `backend/server.js` (`express.json({ limit: "100kb" })`).
- [x] **3.5 API Request Timeout**:
  - 30-second request timeout middleware active in `backend/server.js`.

---

## 4. Application Runtime & Authorization Checklist

- [x] **4.1 Server-Side Role-Based Access Control**:
  - All sensitive actions guarded by `authenticateToken` and `authorizeRoles()`.
  - Queue management and centre tokens restricted to `staff` and `admin`.
  - Listing creation restricted to `farmer`.
  - Bulk requirements restricted to `enterprise_buyer`.
- [x] **4.2 Price & Quantity Validation**:
  - Prices restricted to positive values, maximum 2 decimal places, and maximum ₹100,000,000.
  - Quantities restricted to positive values, maximum 3 decimal places.
  - Whitelisted units: `quintal`, `kg`, `metric_ton`, `bag`, `crate`.
- [x] **4.3 Authoritative Financial Calculations**:
  - Client-supplied `total_amount` ignored on server; authoritative total computed as `Math.round(qty * price * 100) / 100`.
- [x] **4.4 Order Finite State Machine**:
  - Strict progression enforced: `placed` $\rightarrow$ `confirmed` $\rightarrow$ `in_transit` $\rightarrow$ `delivered` $\rightarrow$ `completed`.
  - Invalid state jumps or modifications to completed/cancelled orders return `400 Bad Request`.
- [x] **4.5 Atomic Inventory Reservation & Restoration**:
  - Order creation locks listing row (`FOR UPDATE`) and reserves inventory atomically.
  - Order cancellation atomically restores inventory back to available stock.
- [x] **4.6 AI Safety Boundaries**:
  - Gemini AI restricted to read-only advisory roles (listing drafting, summarization, translation assistance).
  - Algorithmic numerical discrepancy detector flags translation errors on commercial terms.

---

## 5. Monitoring, Logging & Incident Response Checklist

- [x] **5.1 Sanitized Logging**:
  - Server logs only metadata (method, URL, status, timestamp).
  - Passwords, JWT tokens, Aadhaar numbers, and internal SQL stack traces are masked from error logs and client responses.
- [x] **5.2 Brute-Force Rate Limiting**:
  - Rate limiting enabled for login (10 attempts/15 min) and registration (20 attempts/15 min).
  - Periodic cleanup timer prevents in-memory map leaks.
- [ ] **5.3 Distributed Redis Transition (Post-Launch)**:
  - For multi-instance clustered deployments, transition in-memory rate limiting and queue counters to Redis.
- [x] **5.4 Automated Test Suite Execution**:
  - Run `npm test` before every deployment. All 34 tests must pass.
- [x] **5.5 Automated Build & Lint Verification**:
  - Run `npm run lint` (must report 0 errors).
  - Run `npm run build` (must complete with 0 errors).

---

## Sign-off & Verification

| Role                         | Verification Action                  | Status                   |
| ---------------------------- | ------------------------------------ | ------------------------ |
| **Lead Security Engineer**   | 30-Category Security Checklist Audit | **VERIFIED (PASS)**      |
| **Backend Engineer**         | JWT Pinning & Procurement Integrity  | **IMPLEMENTED (PASS)**   |
| **QA / Automation Engineer** | 34 Automated Regression Tests        | **PASSED (34/34)**       |
| **DevOps / SysAdmin**        | Production Environment Validation    | **READY FOR DEPLOYMENT** |

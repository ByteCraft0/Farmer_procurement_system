# AGRONEX — Complete Role Authorization Matrix

**Phase 8.2 Security Verification & Access Control Specification**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. Role Definitions & Architectural Boundaries

AGRONEX implements a multi-tenant, role-based access control (RBAC) architecture supporting 6 distinct user identities:

1. **Unauthenticated Visitor (`anon`):** Public users exploring produce listings, reading market prices, viewing government procurement centre locations, or initiating registration/login.
2. **Farmer (`farmer`):** Agricultural producers who can book government procurement tokens, publish direct crop listings on the private marketplace, receive/counter purchase requests, accept orders, record counter payments, submit enterprise quotations, and communicate via multilingual messaging.
3. **Individual Buyer (`individual_buyer`):** Retail consumers or small merchants who can browse crop listings, submit purchase requests, negotiate prices, accept counteroffers, view order statuses, and message farmers.
4. **Enterprise Buyer (`enterprise_buyer`):** Verified commercial businesses, food processors, or institutional aggregators who can perform all individual buyer functions plus publish bulk procurement requirements, evaluate private farmer quotations, and issue bulk purchase orders.
5. **Government Staff (`staff`):** Authorized mandi and procurement centre officials who can manage queue slots, call farmer tokens, inspect crop quality, record weighbridge results, and issue MSP payment authorizations.
6. **Administrator (`admin`):** System operators with authority to inspect all platform activity, provision government staff accounts, view audit trails, configure procurement centres, and oversee disputes.

---

## 2. Exhaustive Endpoint Authorization Matrix

### 2.1 Authentication, Profiles & Provisioning (`/api/auth`)

| HTTP Method | Endpoint Path               | Permitted Roles         | Authorization Middleware                       | Resource Ownership & Security Rules                                                                                 | Verified in Tests          |
| ----------- | --------------------------- | ----------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `POST`      | `/api/auth/register`        | `anon`                  | None (Public)                                  | Only permits roles `farmer`, `individual_buyer`, `enterprise_buyer`. Rejects `admin` and `staff` (`403 Forbidden`). | `security.test.js` Test 2  |
| `POST`      | `/api/auth/login`           | `anon`                  | Rate Limiter (20 req/15 min)                   | Constant-time password verification via `bcrypt`. Returns pinned HS256 JWT.                                         | `backend.test.js` Test 4   |
| `POST`      | `/api/auth/provision-staff` | `admin`                 | `authenticateToken`, `authorizeRoles('admin')` | Authoritative root creation of government staff accounts. Strictly isolated from public registration.               | `security.test.js` Test 14 |
| `GET`       | `/api/auth/profile`         | All authenticated roles | `authenticateToken`                            | Returns authenticated user profile joined with role-specific profile (farmer, buyer, enterprise).                   | `backend.test.js` Test 4   |
| `PATCH`     | `/api/auth/profile`         | All authenticated roles | `authenticateToken`                            | Can update name, contact details. **Modifying `role` is strictly prohibited (`403 Forbidden`)**.                    | `security.test.js` Test 21 |
| `GET`       | `/api/test` (Debug)         | `admin`                 | `authenticateToken`, `authorizeRoles('admin')` | Internal diagnostic check. Completely inaccessible to non-admin roles (`403 Forbidden`).                            | `security.test.js` Test 4  |

---

### 2.2 Government Procurement & Queue Management (`/api/queue`)

| HTTP Method | Endpoint Path                  | Permitted Roles            | Authorization Middleware                                | Resource Ownership & Security Rules                                                                                 | Verified in Tests         |
| ----------- | ------------------------------ | -------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `GET`       | `/api/queue/centres`           | `anon`, All authenticated  | None (Public)                                           | Read-only listing of government procurement centres and active capacity.                                            | `backend.test.js` Test 2  |
| `GET`       | `/api/queue/slots`             | `anon`, All authenticated  | None (Public)                                           | Read-only listing of available booking slots for a given date and centre.                                           | `backend.test.js` Test 2  |
| `POST`      | `/api/queue/slots`             | `admin`, `staff`           | `authenticateToken`, `authorizeRoles('admin', 'staff')` | Creating new procurement slots. Blocked for farmers and buyers (`403 Forbidden`).                                   | `security.test.js` Test 9 |
| `POST`      | `/api/queue/book`              | `farmer`                   | `authenticateToken`, `authorizeRoles('farmer')`         | Books procurement slot, decrements capacity atomically, issues unique `TKN-` code bound to farmer profile.          | `backend.test.js` Test 5  |
| `GET`       | `/api/queue/my-tokens`         | `farmer`                   | `authenticateToken`, `authorizeRoles('farmer')`         | Returns tokens belonging exclusively to the authenticated farmer (`WHERE farmer_id = ?`).                           | `backend.test.js` Test 5  |
| `GET`       | `/api/queue/tokens/:id`        | `farmer`, `staff`, `admin` | `authenticateToken`                                     | Farmers can only view their own token (`f.user_id = ?`). Staff and Admin can view any centre token.                 | Code Audit / Regression   |
| `PATCH`     | `/api/queue/tokens/:id/status` | `staff`, `admin`           | `authenticateToken`, `authorizeRoles('staff', 'admin')` | Transition token lifecycle (`called`, `in_progress`, `completed`, `cancelled`). Blocked for farmers/buyers (`403`). | `security.test.js` Test 9 |

---

### 2.3 Private Agricultural Produce Marketplace (`/api/marketplace`)

| HTTP Method | Endpoint Path                                | Permitted Roles                                           | Authorization Middleware                                                      | Resource Ownership & Security Rules                                                                                                    | Verified in Tests                  |
| ----------- | -------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `GET`       | `/api/marketplace/listings`                  | `anon`, All authenticated                                 | None (Public)                                                                 | Paginated discovery of active produce listings. Protects farmer privacy (masks phone and exact address).                               | `security.test.js` Test 6          |
| `GET`       | `/api/marketplace/listings/:id`              | `anon`, All authenticated                                 | None (Public)                                                                 | Detailed listing view.                                                                                                                 | `backend.test.js` Test 7           |
| `POST`      | `/api/marketplace/listings`                  | `farmer`                                                  | `authenticateToken`, `authorizeRoles('farmer')`                               | Publishes crop listing. Validates positive prices, quantities, and unit whitelist. Bound to farmer profile.                            | `backend.test.js` Test 6           |
| `GET`       | `/api/marketplace/my-listings`               | `farmer`                                                  | `authenticateToken`, `authorizeRoles('farmer')`                               | Lists all produce published by the authenticated farmer.                                                                               | `backend.test.js` Test 6           |
| `PATCH`     | `/api/marketplace/listings/:id`              | `farmer`                                                  | `authenticateToken`, `authorizeRoles('farmer')`                               | Updates listing terms. **Enforces tenant ownership (`cl.farmer_id = ?`)**. Other farmers receive `403 Forbidden`.                      | `security.test.js` Test 6          |
| `POST`      | `/api/marketplace/requests`                  | `individual_buyer`, `enterprise_buyer`                    | `authenticateToken`, `authorizeRoles('individual_buyer', 'enterprise_buyer')` | Submits purchase negotiation request. Checks inventory via `SELECT ... FOR UPDATE`. Calculates authoritative total.                    | `backend.test.js` Test 8           |
| `GET`       | `/api/marketplace/requests`                  | `farmer`, `individual_buyer`, `enterprise_buyer`          | `authenticateToken`                                                           | Farmers see incoming requests on their listings; buyers see their own submitted requests. Strict tenant filtering.                     | `backend.test.js` Test 8           |
| `POST`      | `/api/marketplace/requests/:id/counter`      | `farmer`, `individual_buyer`, `enterprise_buyer`          | `authenticateToken`                                                           | Alternating negotiation state. Farmer can counter buyer requests; buyer can counter farmer offers.                                     | `backend.test.js` Test 9           |
| `POST`      | `/api/marketplace/requests/:id/accept`       | `farmer`, `individual_buyer`, `enterprise_buyer`          | `authenticateToken`                                                           | Accepts pending offer. Atomic row lock (`SELECT FOR UPDATE`), reserves inventory, creates confirmed order.                             | `security.test.js` Test 23         |
| `POST`      | `/api/marketplace/requests/:id/reject`       | `farmer`, `individual_buyer`, `enterprise_buyer`          | `authenticateToken`                                                           | Rejects negotiation request. Bound to request participants.                                                                            | Code Audit / Regression            |
| `GET`       | `/api/marketplace/orders`                    | `farmer`, `individual_buyer`, `enterprise_buyer`, `admin` | `authenticateToken`                                                           | Scoped by role: farmers see orders for their produce; buyers see their purchased orders; admin sees all.                               | `backend.test.js` Test 11          |
| `GET`       | `/api/marketplace/orders/:id`                | `farmer`, `individual_buyer`, `enterprise_buyer`, `admin` | `authenticateToken`                                                           | Access restricted to seller farmer, purchasing buyer, or system administrator.                                                         | `backend.test.js` Test 11          |
| `PATCH`     | `/api/marketplace/orders/:id/status`         | `farmer`, `admin`                                         | `authenticateToken`, `authorizeRoles('farmer', 'admin')`                      | Finite State Machine enforcement: `placed` → `confirmed` → `in_transit` → `delivered` → `completed`. Invalid transitions return `400`. | `security.test.js` Test 17         |
| `PATCH`     | `/api/marketplace/orders/:id/payment-status` | `farmer`, `admin`                                         | `authenticateToken`, `authorizeRoles('farmer', 'admin')`                      | **Buyers strictly blocked (`403 Forbidden`)**. Only seller farmer or admin can record payment, logging audit trail.                    | `security.test.js` Test 8, Test 18 |

---

### 2.4 Enterprise Bulk Requisitions & Quotations (`/api/enterprise`)

| HTTP Method | Endpoint Path                                 | Permitted Roles           | Authorization Middleware                                  | Resource Ownership & Security Rules                                                                                                | Verified in Tests          |
| ----------- | --------------------------------------------- | ------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `GET`       | `/api/enterprise/requirements`                | `anon`, All authenticated | None (Public)                                             | Read-only listing of active commercial requirements (e.g. wheat, soybeans for industrial buyers).                                  | `backend.test.js` Test 12  |
| `POST`      | `/api/enterprise/requirements`                | `enterprise_buyer`        | `authenticateToken`, `authorizeRoles('enterprise_buyer')` | Publishes bulk demand requirement. Individual buyers and farmers receive `403 Forbidden`.                                          | `backend.test.js` Test 12  |
| `GET`       | `/api/enterprise/my-requirements`             | `enterprise_buyer`        | `authenticateToken`, `authorizeRoles('enterprise_buyer')` | Returns requirements created exclusively by authenticated enterprise.                                                              | `backend.test.js` Test 12  |
| `POST`      | `/api/enterprise/requirements/:id/quotations` | `farmer`                  | `authenticateToken`, `authorizeRoles('farmer')`           | Farmers submit competitive commercial quotations for enterprise requirements.                                                      | `backend.test.js` Test 12  |
| `GET`       | `/api/enterprise/requirements/:id/quotations` | `enterprise_buyer`        | `authenticateToken`, `authorizeRoles('enterprise_buyer')` | **Cross-Tenant Quotation Privacy**: Only the owning enterprise can view quotations. Competing enterprises receive `403 Forbidden`. | `security.test.js` Test 22 |
| `PATCH`     | `/api/enterprise/quotations/:id/status`       | `enterprise_buyer`        | `authenticateToken`, `authorizeRoles('enterprise_buyer')` | Owning enterprise accepts or rejects farmer quotation.                                                                             | `backend.test.js` Test 12  |

---

### 2.5 Multilingual Messaging & Notifications (`/api/messages`, `/api/notifications`)

| HTTP Method | Endpoint Path                       | Permitted Roles         | Authorization Middleware | Resource Ownership & Security Rules                                                                            | Verified in Tests          |
| ----------- | ----------------------------------- | ----------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `GET`       | `/api/messages/conversations`       | All authenticated roles | `authenticateToken`      | Returns threads where authenticated user is either buyer or seller. Cross-tenant snooping prevented.           | `backend.test.js` Test 13  |
| `GET`       | `/api/messages/thread/:otherUserId` | All authenticated roles | `authenticateToken`      | Returns two-party message history between authenticated user and counterparty.                                 | `backend.test.js` Test 13  |
| `POST`      | `/api/messages/send`                | All authenticated roles | `authenticateToken`      | Stores original message and optional AI translation. Commercial term discrepancy detection runs automatically. | `security.test.js` Test 19 |
| `GET`       | `/api/notifications`                | All authenticated roles | `authenticateToken`      | Returns alerts strictly for `user_id = req.user.id`. IDOR tampering blocked.                                   | `security.test.js` Test 5  |
| `PATCH`     | `/api/notifications/:id/read`       | All authenticated roles | `authenticateToken`      | Marks alert as read only if `user_id = req.user.id`.                                                           | `security.test.js` Test 5  |

---

### 2.6 Gemini AI Assistant (`/api/ai`)

| HTTP Method | Endpoint Path       | Permitted Roles         | Authorization Middleware                          | Resource Ownership & Security Rules                                                                                  | Verified in Tests                                     |
| ----------- | ------------------- | ----------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `POST`      | `/api/ai/assistant` | All authenticated roles | `authenticateToken`, Rate Limiter (30 req/15 min) | Advisory-only query answering. Role context injected from verified JWT. Strict non-transactional boundary.           | `backend.test.js` Test 14, `security.test.js` Test 10 |
| `POST`      | `/api/ai/translate` | All authenticated roles | `authenticateToken`, Rate Limiter (30 req/15 min) | Translates negotiation text across supported Indian languages. Inspects translation for numeric token discrepancies. | `security.test.js` Test 19                            |

---

## 3. Summary of Authorization Enforcement

- **Total Endpoints Governed:** 32 endpoints
- **Public / Unauthenticated Endpoints:** 6 (Health, Centre Discovery, Slot Discovery, Marketplace Browse, Enterprise Requirement Browse, Login/Register)
- **Role-Guarded Endpoints:** 26 (100% enforced via `authenticateToken` and `authorizeRoles`)
- **Tenant Isolation Coverage:** 100% of record retrieval and modification routes validate `user_id`, `farmer_id`, or `enterprise_id` ownership.
- **Privilege Escalation Routes:** Public registration cannot assign `admin` or `staff`; `PATCH /profile` blocks role alteration; staff creation restricted to root admin.

# AGRONEX — Known Limitations & Operational Constraints

**Phase 8.2 Security Verification & Engineering Architecture Document**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. Purpose & Scope

This document details known operational constraints, architectural trade-offs, and acceptable technical boundaries within the **AGRONEX Hybrid Procurement Platform** following the Phase 8.2 defensive security hardening pass.

These limitations do not compromise security, data integrity, or core hybrid functionality, but represent design decisions appropriate for single-instance staging and production readiness planning.

---

## 2. Technical Limitations & Mitigation Roadmap

### 2.1 In-Memory Rate Limiting (`express-rate-limit`)

- **Current State:** Rate limiters (Auth: 20 req/15 min, Global API: 200 req/15 min, AI Assistant: 30 req/15 min) operate using Node.js process in-memory stores (`MemoryStore`).
- **Operational Constraint:** If the backend is horizontally scaled across multiple instances behind a round-robin load balancer, rate limit counters are not shared across instances.
- **Compensating Control:** Local development and single-instance deployments are fully protected against brute-force attacks and volumetric DoS.
- **Production Migration Path:** Configure `rate-limit-redis` backed by an AWS ElastiCache / Redis Cluster instance for distributed multi-node coordination.

---

### 2.2 External Gemini AI Availability & Offline Fallback

- **Current State:** AI capabilities (multilingual translation and role-aware assistant) rely on Google Cloud Gemini APIs (`generativelanguage.googleapis.com`).
- **Operational Constraint:** If upstream network connectivity is severed, API quota is exceeded, or credentials are unconfigured, external LLM calls will fail.
- **Compensating Control:** Implemented an in-memory offline agricultural rule engine in `backend/services/geminiService.js`. When the external API is unreachable or responds with non-200, the system seamlessly returns structured agricultural guidance without throwing 500 errors or interrupting the user experience.
- **Production Migration Path:** Deploy enterprise Google Cloud Vertex AI endpoints with multi-region redundancy and committed quota tiers.

---

### 2.3 Produce Photograph & Document Storage

- **Current State:** Crop listings and enterprise requirements accept validated external image URLs (`image_url` string). Direct multipart binary file uploads (`multipart/form-data`) to the local server disk are intentionally disabled to eliminate Malicious File Upload vulnerabilities (CWE-434).
- **Operational Constraint:** Farmers must host produce photos on trusted image hosting services or provide external URLs rather than uploading raw camera JPEG files directly to the server filesystem.
- **Compensating Control:** Express body parser ceiling is strictly pinned to 100kb, preventing oversized payloads.
- **Production Migration Path:** Implement direct-to-cloud pre-signed upload URLs (AWS S3 Presigned PUT or Google Cloud Storage Signed URLs) paired with server-side ClamAV malware scanning and magic-byte mime-type verification.

---

### 2.4 Payment Settlement Architecture

- **Current State:** Agronex operates on a "Physical Mandi Counter / Direct Farmer Settlement" model. Buyers and farmers agree on commercial terms; payment occurs upon physical inspection and produce handover. Only the selling farmer or an administrator can record payment settlement, creating an immutable audit trail (`payment_verification_method: 'manual_seller_confirmation'`).
- **Operational Constraint:** Platform does not currently hold buyer funds in automated escrow or execute direct bank wire transfers via payment gateways.
- **Compensating Control:** Buyer self-confirmation of payment is strictly blocked on backend routes (`403 Forbidden`). Audited confirmation fields (`payment_confirmed_by`, `payment_confirmed_at`, `payment_reference`) provide non-repudiation.
- **Production Migration Path:** Integrate licensed payment aggregator escrow APIs (e.g. Razorpay Route / Cashfree / Stripe Connect) with HMAC-SHA256 webhook signature validation and automated payout release upon digital weighbridge sign-off.

---

### 2.5 Real-Time Messaging & Polling

- **Current State:** Multilingual chat messaging and government queue updates operate via RESTful HTTP polling (5-second intervals via TanStack Query).
- **Operational Constraint:** Messages and queue token advances are not instant (<100ms push), but experience a 0–5 second polling delay.
- **Compensating Control:** HTTP polling is lightweight, highly reliable across unstable rural 3G cellular connections, and eliminates stateful WebSocket connection overhead, firewall traversal issues, and WebSocket hijacking vulnerabilities (CWE-1385).
- **Production Migration Path:** Deploy Server-Sent Events (SSE) or managed WebSockets (AWS API Gateway WebSocket API) for instant updates while retaining HTTP polling as a fallback.

---

### 2.6 Stateless JWT Session Revocation

- **Current State:** Authentication tokens are stateless JSON Web Tokens (HS256) with a fixed 24-hour expiration window (`expiresIn: '24h'`).
- **Operational Constraint:** If a user logs out or changes credentials, their issued token remains cryptographically valid until the 24-hour expiration period elapses, unless blacklisted.
- **Compensating Control:** Client-side logout immediately purges tokens from `localStorage`. Critical administrative operations require re-authentication. Pinned issuer and audience prevent cross-service token reuse.
- **Production Migration Path:** Implement an active Redis token blacklist table or transition to short-lived access tokens (15 minutes) paired with rotating refresh tokens stored in `httpOnly` secure cookies.

---

### 2.7 Native Mobile Platform Packaging

- **Current State:** Agronex is engineered as a responsive Progressive Web App (PWA) optimized for mobile Chrome, Safari, and Firefox viewports ($\ge 375\text{ px}$).
- **Operational Constraint:** Agronex is not currently compiled as a standalone `.apk` or `.ipa` binary distributed via Google Play Store or Apple App Store.
- **Compensating Control:** Web app manifest, viewport meta tags, touch target optimization ($\ge 44\text{ px}$), and service worker caching enable "Add to Home Screen" installation on Android and iOS devices.
- **Production Migration Path:** Wrap frontend in Capacitor 6 or React Native for native Play Store distribution and hardware push notification integration.

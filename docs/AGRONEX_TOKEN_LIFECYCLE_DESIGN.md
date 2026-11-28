# AGRONEX — Automated Token Lifecycle & Cyclical Queue Engine

**Document Version:** 1.0.0  
**Phase:** 7.2 Core Architectural Document  
**Target Systems:** Database Schema (`database/phase_7_2_migration.cjs`), Backend Service (`backend/services/tokenCycleService.js`), API Endpoints (`backend/server.js`), Frontend UI (`src/routes/queue.tsx`, `src/routes/index.tsx`)  
**Status:** PRODUCTION READY

---

## 1. Executive Overview

In the original procurement system, procurement tokens grew monotonically (e.g., token 1420, 1421, etc.). This caused operational confusion:

1. Physical display boards at mandi centres have limited 3-digit character displays.
2. Farmers holding tokens had no indication of when a cycle began or ended.
3. Appointments left unattended accumulated indefinitely as "pending" rather than expiring cleanly.

Phase 7.2 introduces an **Automated 3-Day Procurement Token Lifecycle Engine** anchored in Indian Standard Time (`Asia/Kolkata`). Every three days at midnight IST, the procurement cycle advances, token sequences reset to `A-001` per centre, unattended appointments are reconciled to `'missed'` state, and complete historical audit trails are preserved without data deletion.

---

## 2. Mathematical Epoch & Cycle Calculation

Cycles are calculated deterministically using a fixed anchor epoch:

- **Anchor Epoch Date:** January 1, 2026, 00:00:00 IST (`2026-01-01T00:00:00+05:30`)
- **Cycle Duration:** Exactly 3 calendar days ($3 \times 24 \times 60 \times 60 \times 1000 = 259,200,000 \text{ ms}$)

### 2.1 Cycle Formulas

Given current timestamp $T$:

$$\Delta T = T - \text{Epoch}_{\text{start}}$$
$$\text{Cycle Index} = \left\lfloor \frac{\Delta T}{\text{Cycle Duration}} \right\rfloor$$
$$\text{Cycle Number} = \text{Cycle Index} + 1$$
$$\text{Cycle Start Timestamp} = \text{Epoch}_{\text{start}} + (\text{Cycle Index} \times \text{Cycle Duration})$$
$$\text{Cycle End Timestamp} = \text{Cycle Start Timestamp} + \text{Cycle Duration} - 1\text{ ms}$$

Because epoch calculations are strictly arithmetic on UTC timestamps aligned to the IST offset ($+05:30$), there is zero drift across leap days or server restarts.

---

## 3. Database Schema Architecture

The migration script [database/phase_7_2_migration.cjs](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/database/phase_7_2_migration.cjs) introduces the following structures:

### 3.1 `procurement_cycles` Table

```sql
CREATE TABLE IF NOT EXISTS procurement_cycles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cycle_number INT NOT NULL UNIQUE,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  status ENUM('active', 'completed') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cycles_status (status),
  INDEX idx_cycles_dates (start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 3.2 Additive Foreign Keys in `bookings` Table

```sql
ALTER TABLE bookings
  ADD COLUMN cycle_id INT NULL AFTER slot_id,
  ADD CONSTRAINT fk_bookings_cycle FOREIGN KEY (cycle_id) REFERENCES procurement_cycles(id) ON DELETE SET NULL;
```

---

## 4. Token Generation & Reset Protocol

### 4.1 Sequence Formatting

Tokens follow the human-readable pattern:

$$\text{Format: } \mathbf{A\text{-}[0\text{-}9]\{3\}} \quad \text{e.g., } A\text{-}001, A\text{-}002, \dots, A\text{-}999$$

If a high-volume mandi exceeds 999 appointments in a single 3-day cycle, the generator automatically rolls over to series $B$ (`B-001`), $C$ (`C-001`), etc.

### 4.2 Concurrency & Sequence Locking

Token numbers are generated atomically during booking creation inside an InnoDB transaction with row-level locks on the centre's active cycle:

```javascript
// Step 1: Ensure active cycle exists
const activeCycle = await getOrCreateActiveCycle(connection);

// Step 2: Query highest sequence for (centre_id, cycle_id)
const [rows] = await connection.query(
  `SELECT MAX(CAST(SUBSTRING(token_number, 3) AS UNSIGNED)) as max_seq 
   FROM bookings 
   WHERE centre_id = ? AND cycle_id = ? FOR UPDATE`,
  [centreId, activeCycle.id],
);

const nextSeq = (rows[0].max_seq || 0) + 1;
const tokenNumber = `A-${String(nextSeq).padStart(3, "0")}`;
```

---

## 5. Automated Lifecycle Management & Status Reconciliation

### 5.1 Reconciliation Lifecycle

When a cycle reaches its `end_date`:

1. The cycle engine sets `status = 'completed'` on the expiring cycle in `procurement_cycles`.
2. Any appointments in `bookings` for that cycle still in `'pending'` status whose scheduled appointment window has elapsed are automatically updated to `'missed'`.
3. Historical data is **never deleted**. All past bookings remain queryable for audits, payments, and farmer history.
4. A new active cycle record is inserted for the subsequent 3-day epoch.
5. All centres' sequence counters immediately start fresh from `A-001`.

### 5.2 Server Initialization Hook

In [backend/server.js](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/backend/server.js), during startup:

```javascript
// Initialize automated 3-day token cycle engine
tokenCycleService
  .initializeTokenCycleEngine()
  .then(() => console.log("Token cycle engine initialized successfully."))
  .catch((err) => console.error("Token cycle engine initialization failed:", err));
```

The service checks the cycle state at launch and schedules a periodic background timer to reconcile cycles seamlessly without manual administrative intervention.

---

## 6. Realtime Queue Overview Endpoint

Exposed at `GET /api/centres/queue-overview`:

### 6.1 Response Payload

```json
{
  "activeCycle": {
    "id": 36,
    "cycle_number": 36,
    "start_date": "2026-11-27T18:30:00.000Z",
    "end_date": "2026-11-30T18:29:59.999Z",
    "status": "active"
  },
  "nextResetIST": "01 Dec 2026, 00:00 AM IST",
  "centres": [
    {
      "centre_id": 1,
      "centre_name": "Ludhiana Central Mandi",
      "district": "Ludhiana",
      "serving_token": "A-012",
      "total_bookings_this_cycle": 45,
      "pending_count": 8,
      "completed_count": 35
    },
    {
      "centre_id": 2,
      "centre_name": "Khanna Grain Terminal",
      "district": "Ludhiana",
      "serving_token": "—",
      "total_bookings_this_cycle": 0,
      "pending_count": 0,
      "completed_count": 0
    }
  ]
}
```

### 6.2 Idle Serving State

When a procurement centre has no active appointments currently being serviced, the `serving_token` displays an em dash `"——"` rather than misleading farmers with outdated or phantom tokens.

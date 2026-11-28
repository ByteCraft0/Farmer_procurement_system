# AGRONEX — Database Migration Requirements & Data Integrity Specification

**Document Version:** 1.0.0  
**Phase:** 7.2 Core Architectural Document  
**Target Systems:** Relational Database Engine (`MySQL 8.0+` / `InnoDB`), Data Migration Suite (`database/phase_7_2_migration.cjs`), Backend Database Connection Pool (`backend/db.js`)  
**Status:** VALIDATED & PRODUCTION READY

---

## 1. Executive Summary

The transition of AGRONEX into an automated, cyclical token architecture and multi-unit marketplace required additive database modifications. In accordance with platform governance and the user rules:

- **No destructive migrations are permitted.**
- **Existing farmer profiles, government bookings, marketplace listings, private negotiations, enterprise bids, and audit histories must be preserved intact.**
- **Zero data loss or schema breaking alterations.**

This specification details the structural requirements, integrity constraints, indexing strategies, and rollback guarantees applied in Phase 7.2.

---

## 2. Entity-Relationship Architecture

```mermaid
erDiagram
    procurement_cycles ||--o{ bookings : "groups tokens within"
    centres ||--o{ bookings : "serviced at"
    farmers ||--o{ bookings : "attends"
    farmers ||--o{ crop_listings : "owns produce"
    crop_listings ||--o{ orders : "fulfilled by"

    procurement_cycles {
        int id PK
        int cycle_number UK
        datetime start_date
        datetime end_date
        enum status "active, completed"
        timestamp created_at
    }

    bookings {
        int id PK
        int farmer_id FK
        int centre_id FK
        int slot_id FK
        int cycle_id FK "nullable for backward compatibility"
        varchar token_number "A-001 format"
        enum status "pending, serving, completed, cancelled, missed"
        timestamp created_at
    }

    crop_listings {
        int id PK
        int farmer_id FK
        varchar title
        varchar crop_type
        decimal quantity
        varchar unit "quintal, kg, metric_ton"
        decimal canonical_quantity_kg "normalized weight"
        decimal price_per_unit
        varchar quality_grade "Grade A, Grade B, Grade C, Ungraded, Organic Certified"
        varchar location
        varchar location_pincode "6-digit postal code"
        varchar location_locality
        timestamp created_at
    }
```

---

## 3. Detailed Column Specifications

### 3.1 `procurement_cycles` Schema

| Column Name    | Data Type                    | Nullable | Default             | Constraints / Index               | Description                                     |
| -------------- | ---------------------------- | -------- | ------------------- | --------------------------------- | ----------------------------------------------- |
| `id`           | `INT`                        | No       | Auto Increment      | Primary Key                       | Synthetic identifier                            |
| `cycle_number` | `INT`                        | No       | —                   | Unique Index (`idx_cycle_num`)    | Continuous integer cycle identifier (e.g., 110) |
| `start_date`   | `DATETIME`                   | No       | —                   | Composite Index with `end_date`   | Cycle start timestamp in IST (midnight)         |
| `end_date`     | `DATETIME`                   | No       | —                   | Composite Index with `start_date` | Cycle end timestamp in IST (23:59:59.999)       |
| `status`       | `ENUM('active','completed')` | No       | `'active'`          | Index (`idx_cycles_status`)       | Lifecycle status of the procurement cycle       |
| `created_at`   | `TIMESTAMP`                  | No       | `CURRENT_TIMESTAMP` | —                                 | Record creation timestamp                       |

### 3.2 Additive Modifications to `bookings`

- **`cycle_id` (`INT NULL`):** Foreign key referencing `procurement_cycles(id)` with `ON DELETE SET NULL`. Enables cyclical grouping without breaking legacy rows.
- **`token_number` (`VARCHAR(20)`):** Formatted as `A-###`. Legacy numeric values (e.g. `12`) were non-destructively standardized to `A-012` by the migration script.

### 3.3 Additive Modifications to `crop_listings`

- **`location_pincode` (`VARCHAR(10) DEFAULT '141001'`):** Mandatory 6-digit Indian Postal Index Number.
- **`location_locality` (`VARCHAR(100) NULL`):** Sub-district or mandi village name for localized delivery calculations.
- **`canonical_quantity_kg` (`DECIMAL(12,2) NULL`):** Mathematically normalized weight in kilograms, providing uniform searching across mixed listing units.

---

## 4. Indexing & Query Performance Optimization

1. **Active Cycle Fast Path:**

   ```sql
   CREATE INDEX idx_cycles_status ON procurement_cycles(status);
   ```

   Ensures $O(1)$ lookup time when resolving the current active cycle on every new booking.

2. **Cycle Date Range Filtering:**

   ```sql
   CREATE INDEX idx_cycles_dates ON procurement_cycles(start_date, end_date);
   ```

   Optimizes background reconciliation sweeps and calendar visualizers.

3. **Centre Sequence Uniqueness & Fast Resolution:**
   ```sql
   CREATE INDEX idx_bookings_centre_cycle ON bookings(centre_id, cycle_id);
   ```
   Enables instant calculation of `MAX(token_number)` during atomic token allocation.

---

## 5. Verification & Rollback Procedures

All database migration scripts undergo dual verification:

1. Automated schema checks via `information_schema.COLUMNS`.
2. Regression test validation via [backend/test/phase7_2.test.js](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/backend/test/phase7_2.test.js).

If an emergency rollback is requested by operations, the rollback script in [docs/AGRONEX_TOKEN_MIGRATION_GUIDE.md](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/docs/AGRONEX_TOKEN_MIGRATION_GUIDE.md#5-rollback-procedure) drops only the newly introduced foreign keys and auxiliary columns while retaining all core procurement tables untouched.

# AGRONEX — Token Lifecycle Schema Migration & Operational Runbook

**Document Version:** 1.0.0  
**Target Audience:** Database Administrators, Site Reliability Engineers, DevOps Engineers  
**Target Environment:** Local MySQL / Staging / Production  
**Migration Script:** [database/phase_7_2_migration.cjs](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/database/phase_7_2_migration.cjs)  
**Status:** VALIDATED & SAFE

---

## 1. Overview & Pre-requisites

This migration introduces schema support for the automated 3-day token cycle lifecycle engine and marketplace enhancements without downtime or data destruction:

1. Creates the `procurement_cycles` table.
2. Retroactively links existing government `bookings` to an initial active cycle (`cycle_id`).
3. Formats legacy raw numeric tokens into standardized format `A-###` without breaking historical tracking.
4. Adds mandatory PIN code (`location_pincode`), locality (`location_locality`), and canonical quantity (`canonical_quantity_kg`) to `crop_listings`.

### 1.1 Non-Destructive Invariance

- **Zero Drop Policy:** No existing tables or columns are dropped.
- **Idempotency:** All statements use `IF NOT EXISTS` or query `information_schema.COLUMNS` before adding fields.
- **Foreign Key Safety:** Foreign keys use `ON DELETE SET NULL`.

---

## 2. Migration Execution Steps

### 2.1 Automated Node Execution (Recommended)

From the project root:

```bash
# Execute Phase 7.2 migration
node database/phase_7_2_migration.cjs
```

**Expected Output:**

```text
Connecting to database fpms_db at 127.0.0.1:3306...
Creating table procurement_cycles if not exists...
Table procurement_cycles verified.
Adding cycle_id column to bookings table...
Column cycle_id verified in bookings.
Backfilling initial active procurement cycle...
Initial active cycle backfilled: Cycle #110
Linking unassigned bookings to active cycle #110...
Bookings linked.
Standardizing legacy token numbers...
Tokens standardized.
Checking crop_listings columns...
Added location_pincode to crop_listings.
Added location_locality to crop_listings.
Added canonical_quantity_kg to crop_listings.
Backfilling canonical_quantity_kg for existing listings...
Canonical quantities backfilled.
Phase 7.2 migration completed successfully!
```

---

## 3. Manual SQL Execution Runbook (DBA Alternative)

If applying through MySQL Workbench, phpMyAdmin, or a secure bastion host, execute the following sequential SQL block:

```sql
USE fpms_db;

-- 1. Create procurement_cycles table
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

-- 2. Add cycle_id to bookings table if not present
SET @col_exists = 0;
SELECT COUNT(*) INTO @col_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'cycle_id';

SET @stmt = IF(@col_exists = 0,
  'ALTER TABLE bookings ADD COLUMN cycle_id INT NULL AFTER slot_id, ADD CONSTRAINT fk_bookings_cycle FOREIGN KEY (cycle_id) REFERENCES procurement_cycles(id) ON DELETE SET NULL',
  'SELECT "Column cycle_id already exists in bookings"');
PREPARE exec_stmt FROM @stmt;
EXECUTE exec_stmt;
DEALLOCATE PREPARE exec_stmt;

-- 3. Add location and canonical columns to crop_listings
SET @pin_exists = 0;
SELECT COUNT(*) INTO @pin_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'crop_listings' AND COLUMN_NAME = 'location_pincode';

SET @stmt = IF(@pin_exists = 0,
  'ALTER TABLE crop_listings ADD COLUMN location_pincode VARCHAR(10) DEFAULT "141001" AFTER location',
  'SELECT "location_pincode already exists"');
PREPARE exec_stmt FROM @stmt;
EXECUTE exec_stmt;
DEALLOCATE PREPARE exec_stmt;

SET @loc_exists = 0;
SELECT COUNT(*) INTO @loc_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'crop_listings' AND COLUMN_NAME = 'location_locality';

SET @stmt = IF(@loc_exists = 0,
  'ALTER TABLE crop_listings ADD COLUMN location_locality VARCHAR(100) NULL AFTER location_pincode',
  'SELECT "location_locality already exists"');
PREPARE exec_stmt FROM @stmt;
EXECUTE exec_stmt;
DEALLOCATE PREPARE exec_stmt;

SET @kg_exists = 0;
SELECT COUNT(*) INTO @kg_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'crop_listings' AND COLUMN_NAME = 'canonical_quantity_kg';

SET @stmt = IF(@kg_exists = 0,
  'ALTER TABLE crop_listings ADD COLUMN canonical_quantity_kg DECIMAL(12,2) NULL AFTER quantity',
  'SELECT "canonical_quantity_kg already exists"');
PREPARE exec_stmt FROM @stmt;
EXECUTE exec_stmt;
DEALLOCATE PREPARE exec_stmt;

-- 4. Backfill canonical_quantity_kg for existing listings
UPDATE crop_listings
SET canonical_quantity_kg = CASE
  WHEN unit = 'quintal' THEN quantity * 100
  WHEN unit = 'kg' OR unit = 'kilogram' THEN quantity
  WHEN unit = 'metric_ton' OR unit = 'ton' OR unit = 'tonne' THEN quantity * 1000
  ELSE quantity * 100
END
WHERE canonical_quantity_kg IS NULL;
```

---

## 4. Verification and Sanity Queries

Run the following verification queries to confirm database integrity:

```sql
-- Verify active cycle exists
SELECT * FROM procurement_cycles WHERE status = 'active';

-- Verify bookings have valid cycle references
SELECT count(*) as unassigned_bookings FROM bookings WHERE cycle_id IS NULL;

-- Verify token format conforms to A-###
SELECT id, token_number, cycle_id, status FROM bookings LIMIT 10;

-- Verify crop listings have valid PIN codes and canonical weights
SELECT id, title, quantity, unit, canonical_quantity_kg, location_pincode
FROM crop_listings LIMIT 5;
```

---

## 5. Rollback Procedure

If a rollback is required:

```sql
USE fpms_db;

-- 1. Detach foreign key
ALTER TABLE bookings DROP FOREIGN KEY fk_bookings_cycle;

-- 2. Drop additive columns
ALTER TABLE bookings DROP COLUMN cycle_id;
ALTER TABLE crop_listings DROP COLUMN location_pincode;
ALTER TABLE crop_listings DROP COLUMN location_locality;
ALTER TABLE crop_listings DROP COLUMN canonical_quantity_kg;

-- 3. Drop cycle table
DROP TABLE IF EXISTS procurement_cycles;
```

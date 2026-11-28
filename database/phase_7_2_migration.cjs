const db = require("../backend/db");

async function migrate() {
  const connection = await db.getConnection();
  try {
    console.log("Starting Phase 7.2 additive database migration...");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS procurement_cycles (
        id INT NOT NULL AUTO_INCREMENT,
        centre_id INT NOT NULL,
        cycle_number INT NOT NULL DEFAULT 1,
        start_date DATETIME NOT NULL,
        end_date DATETIME NOT NULL,
        status ENUM('active', 'completed') NOT NULL DEFAULT 'active',
        current_serving_token VARCHAR(20) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uniq_centre_cycle_num (centre_id, cycle_number),
        KEY idx_centre_cycle_status (centre_id, status),
        CONSTRAINT fk_cycle_centre FOREIGN KEY (centre_id) REFERENCES centres (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
    `);
    console.log("Table `procurement_cycles` verified.");

    const [bCols] = await connection.query("DESCRIBE bookings");
    if (!bCols.some((c) => c.Field === "cycle_id")) {
      await connection.query("ALTER TABLE bookings ADD COLUMN cycle_id INT NULL");
      console.log("Added `cycle_id` to `bookings` table.");
    } else {
      console.log("Column `cycle_id` already exists in `bookings`.");
    }

    const [cCols] = await connection.query("DESCRIBE crop_listings");
    if (!cCols.some((c) => c.Field === "location_pincode")) {
      await connection.query(
        "ALTER TABLE crop_listings ADD COLUMN location_pincode VARCHAR(6) NULL",
      );
      console.log("Added `location_pincode` to `crop_listings`.");
    } else {
      console.log("Column `location_pincode` already exists in `crop_listings`.");
    }

    if (!cCols.some((c) => c.Field === "location_locality")) {
      await connection.query(
        "ALTER TABLE crop_listings ADD COLUMN location_locality VARCHAR(150) NULL",
      );
      console.log("Added `location_locality` to `crop_listings`.");
    } else {
      console.log("Column `location_locality` already exists in `crop_listings`.");
    }

    if (!cCols.some((c) => c.Field === "canonical_quantity_kg")) {
      await connection.query(
        "ALTER TABLE crop_listings ADD COLUMN canonical_quantity_kg DECIMAL(14,3) NULL",
      );
      console.log("Added `canonical_quantity_kg` to `crop_listings`.");
    } else {
      console.log("Column `canonical_quantity_kg` already exists in `crop_listings`.");
    }

    // Backfill canonical_quantity_kg for existing listings based on unit
    // 1 quintal = 100 kg, 1 metric_ton = 1000 kg, 1 kg = 1 kg, 1 bag = 50 kg
    await connection.query(`
      UPDATE crop_listings
      SET canonical_quantity_kg = CASE
        WHEN unit = 'kg' THEN available_quantity
        WHEN unit = 'quintal' THEN available_quantity * 100
        WHEN unit = 'metric_ton' THEN available_quantity * 1000
        WHEN unit = 'bag' THEN available_quantity * 50
        ELSE available_quantity * 100
      END
      WHERE canonical_quantity_kg IS NULL OR canonical_quantity_kg = 0;
    `);
    console.log("Backfilled `canonical_quantity_kg` for existing crop listings.");

    // Also populate default location_pincode for existing demo listings if empty
    await connection.query(`
      UPDATE crop_listings
      SET location_pincode = '452001'
      WHERE location_pincode IS NULL OR location_pincode = '';
    `);
    console.log("Populated initial PIN code for existing listings.");

    console.log("Phase 7.2 Database Migration successfully completed!");
    process.exit(0);
  } catch (err) {
    console.error("Migration failed:", err);
    process.exit(1);
  } finally {
    connection.release();
  }
}

migrate();

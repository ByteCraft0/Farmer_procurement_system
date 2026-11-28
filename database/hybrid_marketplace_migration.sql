-- AGRONEX Hybrid Procurement & Private Marketplace Migration
-- Safe additive schema extension for fpms_db
-- Preserves existing tables, bookings, slots, and farmer profiles.

USE `fpms_db`;

-- 1. Extend `users` table:
-- Add preferred_language and expand role enum
ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('farmer', 'staff', 'admin', 'individual_buyer', 'enterprise_buyer') DEFAULT 'farmer';

-- Add preferred_language and email columns if they don't exist
SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS 
  WHERE TABLE_SCHEMA = 'fpms_db' AND TABLE_NAME = 'users' AND COLUMN_NAME = 'preferred_language'
);
SET @sql = IF(@col_exists = 0, 'ALTER TABLE users ADD COLUMN preferred_language VARCHAR(10) DEFAULT ''en''', 'SELECT ''preferred_language exists''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS 
  WHERE TABLE_SCHEMA = 'fpms_db' AND TABLE_NAME = 'users' AND COLUMN_NAME = 'email'
);
SET @sql = IF(@col_exists = 0, 'ALTER TABLE users ADD COLUMN email VARCHAR(150) NULL', 'SELECT ''email exists''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Individual Buyer Profiles
CREATE TABLE IF NOT EXISTS `buyer_profiles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `delivery_address` TEXT DEFAULT NULL,
  `city` VARCHAR(100) DEFAULT NULL,
  `state` VARCHAR(100) DEFAULT NULL,
  `pincode` VARCHAR(10) DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_buyer_user` (`user_id`),
  CONSTRAINT `fk_buyer_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. Enterprise Buyer Profiles
CREATE TABLE IF NOT EXISTS `enterprise_profiles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `company_name` VARCHAR(200) NOT NULL,
  `business_type` ENUM('processing', 'wholesaler', 'exporter', 'retail_chain', 'fmcg', 'other') NOT NULL DEFAULT 'other',
  `gst_number` VARCHAR(50) DEFAULT NULL,
  `contact_person` VARCHAR(100) DEFAULT NULL,
  `contact_email` VARCHAR(150) DEFAULT NULL,
  `contact_phone` VARCHAR(20) DEFAULT NULL,
  `business_address` TEXT DEFAULT NULL,
  `city` VARCHAR(100) DEFAULT NULL,
  `state` VARCHAR(100) DEFAULT NULL,
  `pincode` VARCHAR(10) DEFAULT NULL,
  `verification_status` ENUM('unverified', 'pending', 'verified', 'rejected') DEFAULT 'pending',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_enterprise_user` (`user_id`),
  CONSTRAINT `fk_enterprise_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. Crop Listings (Private Marketplace)
CREATE TABLE IF NOT EXISTS `crop_listings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `farmer_id` INT NOT NULL,
  `crop_name` VARCHAR(100) NOT NULL,
  `category` ENUM('grains', 'pulses', 'oilseeds', 'vegetables', 'fruits', 'spices', 'cash_crops', 'other') NOT NULL DEFAULT 'grains',
  `total_quantity` DECIMAL(12,2) NOT NULL,
  `available_quantity` DECIMAL(12,2) NOT NULL,
  `reserved_quantity` DECIMAL(12,2) NOT NULL DEFAULT '0.00',
  `unit` ENUM('kg', 'quintal', 'metric_ton', 'bag') NOT NULL DEFAULT 'quintal',
  `asking_price` DECIMAL(12,2) NOT NULL,
  `min_order_quantity` DECIMAL(12,2) NOT NULL DEFAULT '1.00',
  `harvest_date` DATE DEFAULT NULL,
  `quality_grade` VARCHAR(50) DEFAULT 'Grade A',
  `location_district` VARCHAR(100) NOT NULL,
  `location_state` VARCHAR(100) NOT NULL,
  `delivery_preference` ENUM('pickup', 'delivery', 'both') NOT NULL DEFAULT 'both',
  `description` TEXT DEFAULT NULL,
  `image_url` VARCHAR(500) DEFAULT NULL,
  `status` ENUM('active', 'reserved', 'sold_out', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_crop_status` (`status`, `crop_name`, `category`),
  KEY `idx_farmer_listings` (`farmer_id`),
  CONSTRAINT `fk_listing_farmer` FOREIGN KEY (`farmer_id`) REFERENCES `farmers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_quantity_valid` CHECK ((`available_quantity` >= 0) AND (`reserved_quantity` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 5. Purchase Requests & Negotiations
CREATE TABLE IF NOT EXISTS `purchase_requests` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `request_number` VARCHAR(40) NOT NULL,
  `listing_id` INT NOT NULL,
  `buyer_id` INT NOT NULL,
  `farmer_id` INT NOT NULL,
  `quantity` DECIMAL(12,2) NOT NULL,
  `unit` VARCHAR(20) NOT NULL DEFAULT 'quintal',
  `offered_price` DECIMAL(12,2) NOT NULL,
  `total_amount` DECIMAL(14,2) NOT NULL,
  `delivery_mode` ENUM('pickup', 'delivery') NOT NULL DEFAULT 'pickup',
  `delivery_address` TEXT DEFAULT NULL,
  `buyer_notes` TEXT DEFAULT NULL,
  `status` ENUM('pending', 'farmer_countered', 'buyer_countered', 'accepted', 'rejected', 'cancelled', 'order_created') NOT NULL DEFAULT 'pending',
  `last_counter_by` ENUM('buyer', 'farmer') DEFAULT 'buyer',
  `counter_price` DECIMAL(12,2) DEFAULT NULL,
  `counter_quantity` DECIMAL(12,2) DEFAULT NULL,
  `counter_notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_request_number` (`request_number`),
  KEY `idx_buyer_requests` (`buyer_id`),
  KEY `idx_farmer_requests` (`farmer_id`),
  KEY `idx_listing_requests` (`listing_id`),
  CONSTRAINT `fk_request_listing` FOREIGN KEY (`listing_id`) REFERENCES `crop_listings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_request_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_request_farmer` FOREIGN KEY (`farmer_id`) REFERENCES `farmers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 6. Negotiation Step History
CREATE TABLE IF NOT EXISTS `negotiation_history` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `request_id` INT NOT NULL,
  `actor_id` INT NOT NULL,
  `actor_role` ENUM('buyer', 'farmer') NOT NULL,
  `proposed_price` DECIMAL(12,2) NOT NULL,
  `proposed_quantity` DECIMAL(12,2) NOT NULL,
  `notes` TEXT DEFAULT NULL,
  `action` ENUM('submitted', 'countered', 'accepted', 'rejected') NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_neg_request` (`request_id`),
  CONSTRAINT `fk_neg_request` FOREIGN KEY (`request_id`) REFERENCES `purchase_requests` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_neg_actor` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 7. Confirmed Orders
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `order_number` VARCHAR(40) NOT NULL,
  `request_id` INT DEFAULT NULL,
  `listing_id` INT NOT NULL,
  `buyer_id` INT NOT NULL,
  `farmer_id` INT NOT NULL,
  `crop_name` VARCHAR(100) NOT NULL,
  `quantity` DECIMAL(12,2) NOT NULL,
  `unit` VARCHAR(20) NOT NULL,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `total_price` DECIMAL(14,2) NOT NULL,
  `delivery_mode` ENUM('pickup', 'delivery') NOT NULL DEFAULT 'pickup',
  `delivery_address` TEXT DEFAULT NULL,
  `order_status` ENUM('placed', 'confirmed', 'in_transit', 'delivered', 'completed', 'cancelled') NOT NULL DEFAULT 'placed',
  `payment_status` ENUM('pending', 'partial', 'paid_at_counter', 'bank_transfer_pending', 'settled') NOT NULL DEFAULT 'pending',
  `payment_verification_method` VARCHAR(50) NOT NULL DEFAULT 'unverified',
  `payment_confirmed_at` TIMESTAMP NULL DEFAULT NULL,
  `payment_confirmed_by` INT DEFAULT NULL,
  `payment_reference` VARCHAR(100) DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `confirmed_at` TIMESTAMP NULL DEFAULT NULL,
  `completed_at` TIMESTAMP NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_order_number` (`order_number`),
  KEY `idx_buyer_orders` (`buyer_id`),
  KEY `idx_farmer_orders` (`farmer_id`),
  KEY `idx_listing_orders` (`listing_id`),
  CONSTRAINT `fk_order_request` FOREIGN KEY (`request_id`) REFERENCES `purchase_requests` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_order_listing` FOREIGN KEY (`listing_id`) REFERENCES `crop_listings` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_order_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_order_farmer` FOREIGN KEY (`farmer_id`) REFERENCES `farmers` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 8. Enterprise Requirements (Demand publishing)
CREATE TABLE IF NOT EXISTS `enterprise_requirements` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `enterprise_id` INT NOT NULL,
  `crop_name` VARCHAR(100) NOT NULL,
  `category` ENUM('grains', 'pulses', 'oilseeds', 'vegetables', 'fruits', 'spices', 'cash_crops', 'other') NOT NULL DEFAULT 'grains',
  `required_quantity` DECIMAL(12,2) NOT NULL,
  `unit` ENUM('kg', 'quintal', 'metric_ton', 'bag') NOT NULL DEFAULT 'quintal',
  `target_price` DECIMAL(12,2) DEFAULT NULL,
  `quality_specifications` TEXT DEFAULT NULL,
  `delivery_location` VARCHAR(250) NOT NULL,
  `delivery_deadline` DATE DEFAULT NULL,
  `status` ENUM('open', 'partially_fulfilled', 'fulfilled', 'closed') NOT NULL DEFAULT 'open',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_enterprise_req` (`enterprise_id`),
  CONSTRAINT `fk_req_enterprise` FOREIGN KEY (`enterprise_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 9. Enterprise Quotations from Farmers
CREATE TABLE IF NOT EXISTS `enterprise_quotations` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `requirement_id` INT NOT NULL,
  `farmer_id` INT NOT NULL,
  `offered_quantity` DECIMAL(12,2) NOT NULL,
  `offered_price` DECIMAL(12,2) NOT NULL,
  `available_date` DATE DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `status` ENUM('submitted', 'shortlisted', 'accepted', 'rejected') NOT NULL DEFAULT 'submitted',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_quote_requirement` (`requirement_id`),
  KEY `idx_quote_farmer` (`farmer_id`),
  CONSTRAINT `fk_quote_requirement` FOREIGN KEY (`requirement_id`) REFERENCES `enterprise_requirements` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_quote_farmer` FOREIGN KEY (`farmer_id`) REFERENCES `farmers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 10. Direct Conversations
CREATE TABLE IF NOT EXISTS `conversations` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `participant_one` INT NOT NULL,
  `participant_two` INT NOT NULL,
  `context_type` ENUM('general', 'listing', 'request', 'order') DEFAULT 'general',
  `context_id` INT DEFAULT NULL,
  `last_message_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_convo_participants` (`participant_one`, `participant_two`, `context_type`, `context_id`),
  CONSTRAINT `fk_convo_p1` FOREIGN KEY (`participant_one`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_convo_p2` FOREIGN KEY (`participant_two`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 11. Multilingual Chat Messages
CREATE TABLE IF NOT EXISTS `messages` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `conversation_id` INT NOT NULL,
  `sender_id` INT NOT NULL,
  `receiver_id` INT NOT NULL,
  `original_text` TEXT NOT NULL,
  `original_language` VARCHAR(10) NOT NULL DEFAULT 'en',
  `translated_text` TEXT DEFAULT NULL,
  `target_language` VARCHAR(10) DEFAULT NULL,
  `is_ai_translated` TINYINT(1) NOT NULL DEFAULT 0,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `discrepancy_detected` TINYINT(1) NOT NULL DEFAULT 0,
  `discrepancy_details` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_msg_conversation` (`conversation_id`),
  KEY `idx_msg_receiver` (`receiver_id`, `is_read`),
  CONSTRAINT `fk_msg_convo` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_msg_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_msg_receiver` FOREIGN KEY (`receiver_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

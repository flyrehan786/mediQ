-- =====================================================================
-- Migration: Platform super user + lab approval workflow
-- Run this once against the lab_management database.
--
--   mysql -u root -p lab_management < migrations/001_super_admin_and_lab_status.sql
--
-- Notes:
--  * MySQL does not support "ADD COLUMN IF NOT EXISTS", so if you have
--    already added the `status` column, just skip that ALTER statement.
-- =====================================================================

USE lab_management;

-- 1. Add the platform-level `super_admin` role to the users table.
--    (lab_id stays NULL for the super user, who is not tied to any lab.)
ALTER TABLE users
  MODIFY COLUMN role ENUM('super_admin', 'admin', 'lab_technician', 'receptionist', 'doctor') NOT NULL;

-- 2. Add an approval status to labs so the super user can approve/activate
--    new lab registrations. Existing labs default to 'approved' so they keep
--    working without interruption.
ALTER TABLE labs
  ADD COLUMN status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved';

-- 3. Seed the single platform super user.
--    Username: superadmin
--    Password: SuperAdmin@123   (CHANGE THIS AFTER FIRST LOGIN)
INSERT INTO users (username, email, password, role, full_name, phone, lab_id)
VALUES (
  'superadmin',
  'superadmin@mediq.com',
  '$2a$10$WC0BvCD/xdEGjxuBmOWACu1hqf7xDv5smPNwWXVe14V3SX41pUx1q',
  'super_admin',
  'Platform Super Administrator',
  NULL,
  NULL
)
ON DUPLICATE KEY UPDATE role = 'super_admin', lab_id = NULL;

-- =====================================================================
-- Migration 002: Per-lab unique codes for patients, tests, orders, reports
--
-- Problem: patient_code, test_code, order_number, and report_number all had
-- global UNIQUE constraints. Each lab's code generator resets to 0 when no
-- records exist for that lab, so a second tenant trying to create PAT0001 /
-- TEST0001 / ORD0001 would hit a duplicate-key error.
--
-- Fix: Convert every affected UNIQUE index from a single-column global index
-- to a composite (lab_id, <code>) index so each lab maintains its own
-- independent, collision-free number sequence.
--
-- Run once against the lab_management database:
--   mysql -u root -p lab_management < migrations/002_per_lab_unique_codes.sql
-- =====================================================================

USE lab_management;

-- -----------------------------------------------------------------------
-- 1. patients.patient_code  →  unique per lab
--    The DB already has a composite index named patient_code_lab_id_unique
--    from a prior partial migration; nothing to do here.
-- -----------------------------------------------------------------------

-- -----------------------------------------------------------------------
-- 2. tests.test_code  →  unique per lab
--    Existing global unique index is named 'test_code'.
-- -----------------------------------------------------------------------
ALTER TABLE tests
  DROP INDEX test_code,
  ADD UNIQUE KEY uq_lab_test_code (lab_id, test_code);

-- -----------------------------------------------------------------------
-- 3. patient_test_orders.order_number  →  unique per lab
--    Existing global unique index is named 'order_number'.
-- -----------------------------------------------------------------------
ALTER TABLE patient_test_orders
  DROP INDEX order_number,
  ADD UNIQUE KEY uq_lab_order_number (lab_id, order_number);

-- -----------------------------------------------------------------------
-- 4. reports.report_number  →  unique per lab
--    Add lab_id column if not present, back-fill from parent order, then
--    convert the unique constraint (existing index is named 'report_number').
-- -----------------------------------------------------------------------
ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS lab_id INT NULL AFTER order_id;

ALTER TABLE reports
  ADD CONSTRAINT fk_reports_lab FOREIGN KEY (lab_id) REFERENCES labs(id);

-- Back-fill lab_id from the parent order (safe for existing data)
UPDATE reports r
  JOIN patient_test_orders o ON r.order_id = o.id
  SET r.lab_id = o.lab_id;

ALTER TABLE reports
  DROP INDEX report_number,
  ADD UNIQUE KEY uq_lab_report_number (lab_id, report_number);

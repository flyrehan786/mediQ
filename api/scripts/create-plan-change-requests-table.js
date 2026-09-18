// One-off migration to create the `plan_change_requests` table. Safe to re-run.
// Usage: node scripts/create-plan-change-requests-table.js
const db = require('../config/database');

const sql = `
CREATE TABLE IF NOT EXISTS plan_change_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lab_id INT NOT NULL,
  requested_by INT NOT NULL,
  current_plan VARCHAR(20) NOT NULL,
  requested_plan VARCHAR(20) NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  note VARCHAR(255),
  reviewed_by INT NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_plan_change_requests_lab FOREIGN KEY (lab_id) REFERENCES labs(id) ON DELETE CASCADE,
  CONSTRAINT fk_plan_change_requests_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_plan_change_requests_lab (lab_id),
  INDEX idx_plan_change_requests_status (status)
);
`;

(async () => {
  try {
    await db.query(sql);
    console.log('[migration] plan_change_requests table ready.');
  } catch (error) {
    console.error('[migration] Failed to create plan_change_requests table:', error.message);
    process.exitCode = 1;
  } finally {
    process.exit();
  }
})();

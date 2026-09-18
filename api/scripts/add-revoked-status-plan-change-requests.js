// One-off migration to add 'revoked' to plan_change_requests.status ENUM. Safe to re-run.
// Usage: node scripts/add-revoked-status-plan-change-requests.js
const db = require('../config/database');

(async () => {
  try {
    await db.query(
      "ALTER TABLE plan_change_requests MODIFY COLUMN status ENUM('pending', 'approved', 'rejected', 'revoked') NOT NULL DEFAULT 'pending'"
    );
    console.log('[migration] plan_change_requests.status now allows "revoked".');
  } catch (error) {
    console.error('[migration] Failed to alter plan_change_requests.status:', error.message);
    process.exitCode = 1;
  } finally {
    process.exit();
  }
})();

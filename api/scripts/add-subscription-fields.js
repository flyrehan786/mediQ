// One-off migration to add subscription/plan fields to the `labs` table. Safe to re-run.
// Usage: node scripts/add-subscription-fields.js
const db = require('../config/database');

const columns = [
  { name: 'plan', ddl: "ADD COLUMN plan VARCHAR(20) NOT NULL DEFAULT 'starter'" },
  { name: 'max_users', ddl: 'ADD COLUMN max_users INT NULL DEFAULT 1' },
  { name: 'max_orders_per_month', ddl: 'ADD COLUMN max_orders_per_month INT NULL DEFAULT 100' },
  { name: 'subscription_start', ddl: 'ADD COLUMN subscription_start DATE NULL' },
  { name: 'subscription_end', ddl: 'ADD COLUMN subscription_end DATE NULL' },
  { name: 'account_status', ddl: "ADD COLUMN account_status ENUM('active','expired','suspended') NOT NULL DEFAULT 'active'" }
];

(async () => {
  try {
    const [existing] = await db.query(
      `SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'labs'`
    );
    const existingNames = new Set(existing.map(r => r.COLUMN_NAME));

    for (const col of columns) {
      if (existingNames.has(col.name)) {
        console.log(`[migration] labs.${col.name} already exists, skipping.`);
        continue;
      }
      await db.query(`ALTER TABLE labs ${col.ddl}`);
      console.log(`[migration] labs.${col.name} added.`);
    }

    // Backfill existing labs with a Starter subscription starting today so the
    // notification/expiry logic has sane values for pre-existing rows.
    await db.query(
      `UPDATE labs
       SET subscription_start = COALESCE(subscription_start, CURDATE()),
           subscription_end = COALESCE(subscription_end, DATE_ADD(CURDATE(), INTERVAL 30 DAY))
       WHERE plan = 'starter' AND subscription_end IS NULL`
    );

    console.log('[migration] labs subscription fields ready.');
  } catch (error) {
    console.error('[migration] Failed:', error.message);
    process.exitCode = 1;
  } finally {
    process.exit();
  }
})();

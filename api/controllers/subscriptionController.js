const db = require('../config/database');
const PLANS = require('../config/plans');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysLeft(subscriptionEnd) {
  if (!subscriptionEnd) return null;
  const today = new Date(new Date().toDateString());
  const end = new Date(new Date(subscriptionEnd).toDateString());
  return Math.ceil((end.getTime() - today.getTime()) / MS_PER_DAY);
}

// Flips an active-but-past-due lab to 'expired'. Returns the (possibly updated) account_status.
async function reconcileExpiry(labId, subscriptionEnd, accountStatus) {
  const remaining = daysLeft(subscriptionEnd);
  if (remaining !== null && remaining < 0 && accountStatus === 'active') {
    await db.query("UPDATE labs SET account_status = 'expired' WHERE id = ?", [labId]);
    return 'expired';
  }
  return accountStatus;
}

// ---------------------------------------------------------------------------
// Tenant: current lab's subscription status + plan usage (for the dashboard).
// ---------------------------------------------------------------------------
exports.getStatus = async (req, res) => {
  try {
    const labId = req.lab_id;
    if (!labId) {
      return res.status(400).json({ error: 'No laboratory associated with this account.' });
    }

    const [[lab]] = await db.query(
      `SELECT plan, max_users, max_orders_per_month, subscription_start, subscription_end, account_status
       FROM labs WHERE id = ?`,
      [labId]
    );
    if (!lab) return res.status(404).json({ error: 'Lab not found' });

    const accountStatus = await reconcileExpiry(labId, lab.subscription_end, lab.account_status);
    const remaining = daysLeft(lab.subscription_end);

    const [[userUsage]] = await db.query(
      `SELECT COUNT(*) AS c FROM users WHERE lab_id = ? AND is_active = TRUE`,
      [labId]
    );
    const [[orderUsage]] = await db.query(
      `SELECT COUNT(*) AS c FROM patient_test_orders
       WHERE lab_id = ? AND created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`,
      [labId]
    );

    const planConfig = PLANS[lab.plan] || PLANS.starter;
    const usersUsed = Number(userUsage.c) || 0;
    const ordersUsed = Number(orderUsage.c) || 0;

    res.json({
      plan: lab.plan,
      planLabel: planConfig.label,
      planPrice: planConfig.price,
      accountStatus,
      subscriptionStart: lab.subscription_start,
      subscriptionEnd: lab.subscription_end,
      daysLeft: remaining,
      expiringSoon: remaining !== null && remaining <= 7 && remaining >= 0,
      expired: accountStatus === 'expired',
      usage: {
        users: {
          used: usersUsed,
          max: lab.max_users,
          remaining: lab.max_users !== null ? Math.max(lab.max_users - usersUsed, 0) : null,
          percent: lab.max_users ? Math.min(Math.round((usersUsed / lab.max_users) * 100), 100) : null
        },
        ordersThisMonth: {
          used: ordersUsed,
          max: lab.max_orders_per_month,
          remaining: lab.max_orders_per_month !== null ? Math.max(lab.max_orders_per_month - ordersUsed, 0) : null,
          percent: lab.max_orders_per_month ? Math.min(Math.round((ordersUsed / lab.max_orders_per_month) * 100), 100) : null
        }
      }
    });
  } catch (error) {
    console.error('Error fetching subscription status:', error);
    res.status(500).json({ error: 'Failed to fetch subscription status' });
  }
};

// Applies a plan's limits to a lab, extending/activating its subscription cycle.
// Shared by super-admin "reactivate" and "approve plan change request" actions.
async function applyPlan(labId, planKey) {
  const planConfig = PLANS[planKey] || PLANS.starter;
  const [[existing]] = await db.query('SELECT subscription_end FROM labs WHERE id = ?', [labId]);

  const today = new Date(new Date().toDateString());
  const currentEnd = existing?.subscription_end ? new Date(new Date(existing.subscription_end).toDateString()) : null;
  const base = currentEnd && currentEnd > today ? currentEnd : today;
  const subscriptionEnd = planConfig.durationDays
    ? new Date(base.getTime() + planConfig.durationDays * MS_PER_DAY)
    : null;

  await db.query(
    `UPDATE labs
     SET plan = ?, max_users = ?, max_orders_per_month = ?,
         subscription_start = COALESCE(subscription_start, CURDATE()),
         subscription_end = ?, account_status = 'active'
     WHERE id = ?`,
    [planKey, planConfig.maxUsers, planConfig.maxOrdersPerMonth, subscriptionEnd, labId]
  );
}

// ---------------------------------------------------------------------------
// Super admin: reactivate (or renew/change plan for) a tenant's subscription.
// ---------------------------------------------------------------------------
exports.reactivateLab = async (req, res) => {
  try {
    const { id } = req.params;
    const { plan } = req.body;

    const [[existing]] = await db.query('SELECT id, plan FROM labs WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Lab not found' });

    const planKey = PLANS[plan] ? plan : existing.plan;
    await applyPlan(id, planKey);

    res.json({ success: true, message: 'Subscription reactivated successfully' });
  } catch (error) {
    console.error('Error reactivating lab:', error);
    res.status(500).json({ error: 'Failed to reactivate subscription' });
  }
};

// ---------------------------------------------------------------------------
// Super admin: suspend a tenant's account (manual lock, independent of expiry).
// ---------------------------------------------------------------------------
exports.suspendLab = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query("UPDATE labs SET account_status = 'suspended' WHERE id = ?", [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Lab not found' });
    res.json({ success: true, message: 'Lab suspended successfully' });
  } catch (error) {
    console.error('Error suspending lab:', error);
    res.status(500).json({ error: 'Failed to suspend lab' });
  }
};

// ---------------------------------------------------------------------------
// Tenant: request a plan change (admin role only, enforced via route middleware).
// ---------------------------------------------------------------------------
exports.requestPlanChange = async (req, res) => {
  try {
    const labId = req.lab_id;
    const { plan } = req.body;
    if (!PLANS[plan]) {
      return res.status(400).json({ error: 'Invalid plan selected' });
    }

    const [[lab]] = await db.query('SELECT plan FROM labs WHERE id = ?', [labId]);
    if (!lab) return res.status(404).json({ error: 'Lab not found' });

    if (plan === lab.plan) {
      return res.status(400).json({ error: `Your lab is already on the ${PLANS[plan].label} plan.` });
    }

    const [[pending]] = await db.query(
      "SELECT id FROM plan_change_requests WHERE lab_id = ? AND status = 'pending'",
      [labId]
    );
    if (pending) {
      return res.status(400).json({ error: 'You already have a pending plan change request.' });
    }

    await db.query(
      `INSERT INTO plan_change_requests (lab_id, requested_by, current_plan, requested_plan)
       VALUES (?, ?, ?, ?)`,
      [labId, req.user.id, lab.plan, plan]
    );

    res.status(201).json({ success: true, message: 'Plan change request submitted for review.' });
  } catch (error) {
    console.error('Error requesting plan change:', error);
    res.status(500).json({ error: 'Failed to submit plan change request' });
  }
};

// ---------------------------------------------------------------------------
// Tenant: revoke (cancel) own lab's pending plan change request.
// ---------------------------------------------------------------------------
exports.revokePlanChangeRequest = async (req, res) => {
  try {
    const labId = req.lab_id;
    const { id } = req.params;

    const [[request]] = await db.query(
      'SELECT id, status FROM plan_change_requests WHERE id = ? AND lab_id = ?',
      [id, labId]
    );
    if (!request) return res.status(404).json({ error: 'Plan change request not found' });
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be revoked' });
    }

    await db.query(
      "UPDATE plan_change_requests SET status = 'revoked', reviewed_at = NOW() WHERE id = ?",
      [id]
    );

    res.json({ success: true, message: 'Plan change request revoked.' });
  } catch (error) {
    console.error('Error revoking plan change request:', error);
    res.status(500).json({ error: 'Failed to revoke plan change request' });
  }
};

// ---------------------------------------------------------------------------
// Tenant: view own lab's plan change requests (most recent first).
// ---------------------------------------------------------------------------
exports.getMyPlanChangeRequests = async (req, res) => {
  try {
    const labId = req.lab_id;
    const [rows] = await db.query(
      `SELECT id, current_plan, requested_plan, status, note, created_at, reviewed_at
       FROM plan_change_requests WHERE lab_id = ? ORDER BY created_at DESC LIMIT 10`,
      [labId]
    );
    res.json({ data: rows });
  } catch (error) {
    console.error('Error fetching plan change requests:', error);
    res.status(500).json({ error: 'Failed to fetch plan change requests' });
  }
};

// ---------------------------------------------------------------------------
// Super admin: list all plan change requests (optionally filtered by status).
// ---------------------------------------------------------------------------
exports.getAllPlanChangeRequests = async (req, res) => {
  try {
    const { status } = req.query;
    let whereClause = 'WHERE 1=1';
    const params = [];
    if (status) {
      whereClause += ' AND r.status = ?';
      params.push(status);
    }

    const [rows] = await db.query(
      `SELECT r.id, r.lab_id, l.name AS lab_name, r.current_plan, r.requested_plan, r.status, r.note,
              r.created_at, r.reviewed_at, u.username AS requested_by_username, ru.username AS reviewed_by_username
       FROM plan_change_requests r
       JOIN labs l ON r.lab_id = l.id
       JOIN users u ON r.requested_by = u.id
       LEFT JOIN users ru ON r.reviewed_by = ru.id
       ${whereClause}
       ORDER BY r.created_at DESC`,
      params
    );

    res.json({ data: rows });
  } catch (error) {
    console.error('Error fetching plan change requests:', error);
    res.status(500).json({ error: 'Failed to fetch plan change requests' });
  }
};

// ---------------------------------------------------------------------------
// Super admin: approve or reject a pending plan change request.
// ---------------------------------------------------------------------------
exports.reviewPlanChangeRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, note } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Invalid action. Must be approve or reject.' });
    }

    const [[request]] = await db.query('SELECT * FROM plan_change_requests WHERE id = ?', [id]);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'This request has already been reviewed.' });
    }

    if (action === 'approve') {
      await applyPlan(request.lab_id, request.requested_plan);
    }

    await db.query(
      `UPDATE plan_change_requests
       SET status = ?, note = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [action === 'approve' ? 'approved' : 'rejected', note || null, req.user.id, id]
    );

    res.json({ success: true, message: `Plan change request ${action === 'approve' ? 'approved' : 'rejected'}.` });
  } catch (error) {
    console.error('Error reviewing plan change request:', error);
    res.status(500).json({ error: 'Failed to review plan change request' });
  }
};

module.exports.PLANS = PLANS;


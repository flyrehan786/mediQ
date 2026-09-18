const db = require('../config/database');
const bcrypt = require('bcryptjs');

// ---------------------------------------------------------------------------
// Platform overview
// ---------------------------------------------------------------------------
exports.getStats = async (req, res) => {
  try {
    const [[labStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_labs,
        SUM(status = 'pending')  AS pending_labs,
        SUM(status = 'approved') AS approved_labs,
        SUM(status = 'rejected') AS rejected_labs
      FROM labs
    `);

    const [[userStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_users,
        SUM(is_active = 1) AS active_users
      FROM users
      WHERE role <> 'super_admin'
    `);

    const [usersByRole] = await db.query(`
      SELECT role, COUNT(*) AS count
      FROM users
      WHERE role <> 'super_admin'
      GROUP BY role
      ORDER BY count DESC
    `);

    // Top labs by user count, with patient/doctor/order counts for a multi-series comparison.
    const [topLabs] = await db.query(`
      SELECT
        l.id, l.name,
        (SELECT COUNT(*) FROM users u WHERE u.lab_id = l.id AND u.role <> 'super_admin') AS user_count,
        (SELECT COUNT(*) FROM patients p WHERE p.lab_id = l.id AND p.is_active = TRUE) AS patient_count,
        (SELECT COUNT(*) FROM doctors d WHERE d.lab_id = l.id AND d.is_active = TRUE) AS doctor_count,
        (SELECT COUNT(*) FROM patient_test_orders o WHERE o.lab_id = l.id) AS order_count
      FROM labs l
      ORDER BY user_count DESC, l.name ASC
      LIMIT 6
    `);

    // Platform-wide totals across every lab.
    const [[patientCount]] = await db.query(`SELECT COUNT(*) AS c FROM patients WHERE is_active = TRUE`);
    const [[doctorCount]]  = await db.query(`SELECT COUNT(*) AS c FROM doctors WHERE is_active = TRUE`);
    const [[testCount]]    = await db.query(`SELECT COUNT(*) AS c FROM tests WHERE is_active = TRUE`);
    const [[orderCount]]   = await db.query(`SELECT COUNT(*) AS c FROM patient_test_orders`);

    // Orders by status, platform-wide.
    const [ordersByStatus] = await db.query(`
      SELECT status, COUNT(*) AS count
      FROM patient_test_orders
      GROUP BY status
    `);

    // New lab registrations per month, last 6 months, platform-wide.
    const [labGrowth] = await db.query(`
      SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
      FROM labs
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month ASC
    `);

    const totalUsers = Number(userStats.total_users) || 0;
    const activeUsers = Number(userStats.active_users) || 0;

    res.json({
      labs: {
        total: Number(labStats.total_labs) || 0,
        pending: Number(labStats.pending_labs) || 0,
        approved: Number(labStats.approved_labs) || 0,
        rejected: Number(labStats.rejected_labs) || 0
      },
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: totalUsers - activeUsers,
        byRole: usersByRole.map(r => ({ role: r.role, count: Number(r.count) || 0 }))
      },
      topLabs: topLabs.map(l => ({
        id: l.id,
        name: l.name,
        user_count: Number(l.user_count) || 0,
        patient_count: Number(l.patient_count) || 0,
        doctor_count: Number(l.doctor_count) || 0,
        order_count: Number(l.order_count) || 0
      })),
      totals: {
        patients: Number(patientCount.c) || 0,
        doctors: Number(doctorCount.c) || 0,
        tests: Number(testCount.c) || 0,
        orders: Number(orderCount.c) || 0
      },
      ordersByStatus: ordersByStatus.map(s => ({ status: s.status, count: Number(s.count) || 0 })),
      labGrowth: labGrowth.map(g => ({ month: g.month, count: Number(g.count) || 0 }))
    });
  } catch (error) {
    console.error('Error fetching platform stats:', error);
    res.status(500).json({ error: 'Failed to fetch platform stats' });
  }
};

// ---------------------------------------------------------------------------
// Labs management
// ---------------------------------------------------------------------------
exports.getAllLabs = async (req, res) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status) {
      whereClause += ' AND l.status = ?';
      params.push(status);
    }
    if (search) {
      whereClause += ' AND (l.name LIKE ? OR l.email LIKE ? OR l.registration_number LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [countResult] = await db.query(
      `SELECT COUNT(*) AS total FROM labs l ${whereClause}`,
      params
    );

    const dataQuery = `
      SELECT
        l.id, l.name, l.email, l.phone, l.address, l.registration_number, l.status, l.created_at,
        l.plan, l.max_users, l.max_orders_per_month, l.subscription_start, l.subscription_end, l.account_status,
        (SELECT COUNT(*) FROM users u WHERE u.lab_id = l.id) AS user_count,
        (SELECT COUNT(*) FROM patients p WHERE p.lab_id = l.id) AS patient_count,
        (SELECT COUNT(*) FROM doctors d WHERE d.lab_id = l.id) AS doctor_count,
        (SELECT COUNT(*) FROM tests t WHERE t.lab_id = l.id) AS test_count,
        (SELECT COUNT(*) FROM patient_test_orders o WHERE o.lab_id = l.id) AS order_count,
        (SELECT COUNT(*) FROM patient_test_orders o WHERE o.lab_id = l.id
           AND o.created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01') ) AS orders_this_month
      FROM labs l
      ${whereClause}
      ORDER BY l.id DESC
      LIMIT ? OFFSET ?
    `;
    const [labs] = await db.query(dataQuery, [...params, parseInt(limit), parseInt(offset)]);

    // Lazily flip any active-but-past-due labs to 'expired' so the list reflects reality.
    const today = new Date(new Date().toDateString());
    const expiredIds = labs
      .filter(l => l.account_status === 'active' && l.subscription_end && new Date(l.subscription_end) < today)
      .map(l => l.id);
    if (expiredIds.length) {
      await db.query(`UPDATE labs SET account_status = 'expired' WHERE id IN (?)`, [expiredIds]);
      labs.forEach(l => { if (expiredIds.includes(l.id)) l.account_status = 'expired'; });
    }

    const withDaysLeft = labs.map(l => ({
      ...l,
      days_left: l.subscription_end
        ? Math.ceil((new Date(new Date(l.subscription_end).toDateString()) - today) / (24 * 60 * 60 * 1000))
        : null
    }));

    res.json({
      data: withDaysLeft,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching labs:', error);
    res.status(500).json({ error: 'Failed to fetch labs' });
  }
};


exports.getLabById = async (req, res) => {
  try {
    const { id } = req.params;
    const [labs] = await db.query(
      `SELECT id, name, email, phone, address, registration_number, status,
              plan, max_users, max_orders_per_month, subscription_start, subscription_end, account_status
       FROM labs WHERE id = ?`,
      [id]
    );
    if (labs.length === 0) {
      return res.status(404).json({ error: 'Lab not found' });
    }

    const [users] = await db.query(
      `SELECT id, username, email, role, full_name, phone, is_active, created_at
       FROM users WHERE lab_id = ? ORDER BY created_at DESC`,
      [id]
    );

    res.json({ ...labs[0], users });
  } catch (error) {
    console.error('Error fetching lab:', error);
    res.status(500).json({ error: 'Failed to fetch lab' });
  }
};


// Approve / reject / re-activate a lab registration.
exports.updateLabStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ['pending', 'approved', 'rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }

    const [result] = await db.query('UPDATE labs SET status = ? WHERE id = ?', [status, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Lab not found' });
    }

    res.json({ success: true, message: `Lab ${status} successfully` });
  } catch (error) {
    console.error('Error updating lab status:', error);
    res.status(500).json({ error: 'Failed to update lab status' });
  }
};

// Permanently remove a lab. Blocked while any tenant data still references it.
exports.deleteLab = async (req, res) => {
  try {
    const { id } = req.params;

    const [labs] = await db.query('SELECT id, name FROM labs WHERE id = ?', [id]);
    if (labs.length === 0) {
      return res.status(404).json({ error: 'Lab not found' });
    }

    const dependentTables = [
      { table: 'users', label: 'users' },
      { table: 'patients', label: 'patients' },
      { table: 'doctors', label: 'doctors' },
      { table: 'tests', label: 'tests' },
      { table: 'test_categories', label: 'test categories' },
      { table: 'patient_test_orders', label: 'orders' }
    ];

    const blockers = [];
    for (const dep of dependentTables) {
      const [[row]] = await db.query(`SELECT COUNT(*) AS c FROM ${dep.table} WHERE lab_id = ?`, [id]);
      if (Number(row.c) > 0) {
        blockers.push(`${Number(row.c)} ${dep.label}`);
      }
    }

    if (blockers.length > 0) {
      return res.status(400).json({
        error: `Cannot delete "${labs[0].name}" — it still has ${blockers.join(', ')}. Remove or reassign that data first.`
      });
    }

    await db.query('DELETE FROM labs WHERE id = ?', [id]);
    res.json({ success: true, message: 'Lab deleted successfully' });
  } catch (error) {
    console.error('Error deleting lab:', error);
    res.status(500).json({ error: 'Failed to delete lab' });
  }
};

// ---------------------------------------------------------------------------
// Cross-lab user management
// ---------------------------------------------------------------------------
exports.getAllUsers = async (req, res) => {
  try {
    const { search, lab_id, role, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = "WHERE u.role <> 'super_admin'";
    const params = [];

    if (lab_id) {
      whereClause += ' AND u.lab_id = ?';
      params.push(lab_id);
    }
    if (role) {
      whereClause += ' AND u.role = ?';
      params.push(role);
    }
    if (search) {
      whereClause += ' AND (u.username LIKE ? OR u.email LIKE ? OR u.full_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [countResult] = await db.query(
      `SELECT COUNT(*) AS total FROM users u ${whereClause}`,
      params
    );

    const dataQuery = `
      SELECT
        u.id, u.username, u.email, u.role, u.full_name, u.phone, u.is_active,
        u.created_at, u.lab_id, l.name AS lab_name
      FROM users u
      LEFT JOIN labs l ON u.lab_id = l.id
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const [users] = await db.query(dataQuery, [...params, parseInt(limit), parseInt(offset)]);

    res.json({
      data: users,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};

exports.createUser = async (req, res) => {
  const { username, email, password, role, full_name, phone, lab_id } = req.body;

  if (!username || !email || !password || !role || !full_name || !lab_id) {
    return res.status(400).json({ error: 'All required fields (including lab) must be provided' });
  }
  if (role === 'super_admin') {
    return res.status(400).json({ error: 'Cannot create another super admin' });
  }

  try {
    const [existing] = await db.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      `INSERT INTO users (username, email, password, role, full_name, phone, is_active, lab_id)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [username, email, hashedPassword, role, full_name, phone || null, lab_id]
    );

    res.status(201).json({ success: true, message: 'User created successfully', data: { id: result.insertId } });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
};

exports.updateUser = async (req, res) => {
  const { id } = req.params;
  const { username, email, password, role, full_name, phone, is_active, lab_id } = req.body;

  if (!username || !email || !role || !full_name) {
    return res.status(400).json({ error: 'All required fields must be provided' });
  }
  if (role === 'super_admin') {
    return res.status(400).json({ error: 'Cannot promote a user to super admin' });
  }

  try {
    // Never allow editing the super user through this endpoint.
    const [target] = await db.query('SELECT role FROM users WHERE id = ?', [id]);
    if (target.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (target[0].role === 'super_admin') {
      return res.status(403).json({ error: 'The super admin account cannot be modified here' });
    }

    const [existing] = await db.query(
      'SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?',
      [username, email, id]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    let query;
    let params;
    if (password && password.trim() !== '') {
      const hashedPassword = await bcrypt.hash(password, 10);
      query = `UPDATE users SET username = ?, email = ?, password = ?, role = ?, full_name = ?, phone = ?, is_active = ?, lab_id = ? WHERE id = ?`;
      params = [username, email, hashedPassword, role, full_name, phone || null, is_active ? 1 : 0, lab_id || null, id];
    } else {
      query = `UPDATE users SET username = ?, email = ?, role = ?, full_name = ?, phone = ?, is_active = ?, lab_id = ? WHERE id = ?`;
      params = [username, email, role, full_name, phone || null, is_active ? 1 : 0, lab_id || null, id];
    }

    await db.query(query, params);
    res.json({ success: true, message: 'User updated successfully' });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const [target] = await db.query('SELECT role FROM users WHERE id = ?', [id]);
    if (target.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (target[0].role === 'super_admin') {
      return res.status(403).json({ error: 'The super admin account cannot be deactivated' });
    }

    await db.query('UPDATE users SET is_active = NOT is_active WHERE id = ?', [id]);
    res.json({ success: true, message: 'User status updated successfully' });
  } catch (error) {
    console.error('Error toggling user status:', error);
    res.status(500).json({ error: 'Failed to update user status' });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const [target] = await db.query('SELECT role FROM users WHERE id = ?', [id]);
    if (target.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (target[0].role === 'super_admin') {
      return res.status(403).json({ error: 'The super admin account cannot be deleted' });
    }

    await db.query('UPDATE users SET is_active = 0 WHERE id = ?', [id]);
    res.json({ success: true, message: 'User deactivated successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

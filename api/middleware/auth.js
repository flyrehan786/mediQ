const jwt = require('jsonwebtoken');
const db = require('../config/database');

if (!process.env.JWT_SECRET) {
  throw new Error('Missing required JWT_SECRET environment variable');
}

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;

    // Platform super user is not tied to a single lab.
    if (decoded.role === 'super_admin') {
      req.isSuperAdmin = true;
      return next();
    }

    let labId = decoded.lab_id;

    if (!labId && decoded.id) {
      const [users] = await db.query(
        'SELECT lab_id FROM users WHERE id = ? AND is_active = TRUE',
        [decoded.id]
      );
      if (users.length && users[0].lab_id) {
        labId = users[0].lab_id;
      }
    }

    if (!labId) {
      return res.status(403).json({
        error: 'Access denied. Your account is not linked to a laboratory. Please contact your administrator.'
      });
    }

    req.lab_id = labId;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    const userRole = req.user?.role;
    if (!userRole) {
      return res.status(403).json({ error: 'Access denied. User role not found.' });
    }


    if (!roles.includes(userRole)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    next();
  };
};

// Restricts a route to the platform super user only.
const superAdminOnly = (req, res, next) => {
  if (req.user?.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied. Super admin privileges required.' });
  }
  next();
};

// Resolves the effective lab_id to scope a query/write to.
// Tenant users can NEVER override their own lab_id via query/body params - only the
// lab_id embedded in their JWT (req.lab_id) is trusted. Only the platform super admin
// may explicitly target a lab via ?lab_id= or body.lab_id (used for cross-lab admin views).
const resolveLabId = (req, explicit) => {
  if (req.isSuperAdmin) {
    return explicit || null;
  }
  return req.lab_id || null;
};

module.exports = { auth, authorize, superAdminOnly, resolveLabId };

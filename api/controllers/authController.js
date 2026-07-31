const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const emailService = require('../services/emailService');

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    const [users] = await db.query(
      'SELECT * FROM users WHERE username = ? AND is_active = TRUE',
      [username]
    );

    if (users.length === 0) {
      console.log('user length is 0');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];
    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      console.log('password is not valid');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Platform super user logs in without being tied to a lab.
    if (user.role === 'super_admin') {
      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        (process.env.JWT_SECRET || 'your_jwt_secret_key_here_change_in_production'),
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      );

      return res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          full_name: user.full_name,
          lab_id: null
        }
      });
    }

    if (!user.lab_id) {
      return res.status(403).json({
        error: 'Your account is not linked to a laboratory. Please contact your administrator.'
      });
    }

    // Block access until the lab has been approved by the platform super user.
    const [labs] = await db.query('SELECT status FROM labs WHERE id = ?', [user.lab_id]);
    if (labs.length && labs[0].status && labs[0].status !== 'approved') {
      const message = labs[0].status === 'rejected'
        ? 'Your laboratory registration has been rejected. Please contact support.'
        : 'Your laboratory is awaiting approval. Please contact your administrator.';
      return res.status(403).json({ error: message });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, lab_id: user.lab_id },
      (process.env.JWT_SECRET || 'your_jwt_secret_key_here_change_in_production'),
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
        lab_id: user.lab_id
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.registerLab = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { name, username, email, password, phone, address, registration_number } = req.body;

    // 1. Create the lab (pending approval by the platform super user)
    const [labResult] = await connection.query(
      'INSERT INTO labs (name, email, phone, address, registration_number, status) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, phone, address, registration_number, 'pending']
    );
    const labId = labResult.insertId;

    // 2. Create the admin user for the lab
    const hashedPassword = await bcrypt.hash(password, 10);
    await connection.query(
      'INSERT INTO users (username, email, password, role, full_name, lab_id) VALUES (?, ?, ?, ?, ?, ?)',
      [username, email, hashedPassword, 'admin', username, labId] // Using username as full_name
    );

    await connection.commit();
    res.status(201).json({ message: 'Lab and admin user created successfully' });

    // Best-effort welcome email — never block or fail the registration on email errors.
    (async () => {
      try {
        if (email) {
          await emailService.sendWelcomeEmail(email, name, username);
        }
      } catch (emailError) {
        console.error('Failed to send welcome email:', emailError.message);
      }
    })();
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
};

exports.getProfile = async (req, res) => {
  try {
    const [users] = await db.query(
      'SELECT id, username, email, role, full_name, phone, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(users[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

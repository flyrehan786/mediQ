const db = require('../config/database');

// Ensure the contact_messages table exists (no automatic migrations in this project).
let tableEnsured = false;
async function ensureTable() {
  if (tableEnsured) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(200) NOT NULL,
      email VARCHAR(200) NOT NULL,
      message TEXT NOT NULL,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  tableEnsured = true;
}

// POST /api/contact  (public)
exports.createMessage = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim();
    const message = (req.body.message || '').trim();

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email and message are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    if (message.length > 5000) {
      return res.status(400).json({ error: 'Message is too long.' });
    }

    await ensureTable();
    await db.query(
      'INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)',
      [name, email, message]
    );

    res.status(201).json({ success: true, message: 'Your message has been sent. We will get back to you shortly.' });
  } catch (error) {
    console.error('Error saving contact message:', error);
    res.status(500).json({ error: 'Failed to send message.' });
  }
};

// GET /api/admin/messages  (super admin)
exports.getMessages = async (req, res) => {
  try {
    await ensureTable();
    const [rows] = await db.query(
      'SELECT id, name, email, message, is_read, created_at FROM contact_messages ORDER BY created_at DESC'
    );
    const [[counts]] = await db.query(
      'SELECT COUNT(*) AS total, SUM(is_read = 0) AS unread FROM contact_messages'
    );
    res.json({
      data: rows,
      total: Number(counts.total) || 0,
      unread: Number(counts.unread) || 0
    });
  } catch (error) {
    console.error('Error fetching contact messages:', error);
    res.status(500).json({ error: 'Failed to load messages.' });
  }
};

// PATCH /api/admin/messages/:id/read  (super admin)
exports.markRead = async (req, res) => {
  try {
    await ensureTable();
    const { id } = req.params;
    const isRead = req.body.is_read === false ? 0 : 1;
    await db.query('UPDATE contact_messages SET is_read = ? WHERE id = ?', [isRead, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating message:', error);
    res.status(500).json({ error: 'Failed to update message.' });
  }
};

// DELETE /api/admin/messages/:id  (super admin)
exports.deleteMessage = async (req, res) => {
  try {
    await ensureTable();
    const { id } = req.params;
    await db.query('DELETE FROM contact_messages WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({ error: 'Failed to delete message.' });
  }
};

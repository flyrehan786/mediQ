const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./config/database');
const pkg = require('./package.json');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Routes
app.use('/api', require('./routes'));

// Health check
app.get('/health', async (req, res) => {
  let dbStatus = {
    connected: false,
    error: null,
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    name: process.env.DB_NAME || 'lab_management',
    port: process.env.DB_PORT || 3306,
    ssl: process.env.DB_SSL === 'true'
  };

  try {
    await db.query('SELECT 1');
    dbStatus.connected = true;
  } catch (err) {
    dbStatus.connected = false;
    dbStatus.error = err.message;
  }

  res.status(dbStatus.connected ? 200 : 503).json({
    status: dbStatus.connected ? 'OK' : 'DEGRADED',
    message: 'Laboratory Management System API is running',
    version: pkg.version || '1.0.0',
    environment: process.env.NODE_ENV || 'production',
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbStatus,
    endpoints: {
      login: '/api/auth/login',
      patients: '/api/patients',
      doctors: '/api/doctors',
      tests: '/api/tests',
      orders: '/api/orders',
      dashboard: '/api/dashboard/stats'
    },
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`API URL: http://localhost:${PORT}/api`);
});

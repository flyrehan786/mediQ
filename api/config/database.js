const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const caPath = path.join(__dirname, '..', 'certs', 'ca.pem');
const hasCaFile = fs.existsSync(caPath);
const caCert = hasCaFile ? fs.readFileSync(caPath, 'utf8') : undefined;

// Credentials must come from the environment - never hardcode secrets in source.
const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required database environment variables: ${missing.join(', ')}`);
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // ssl: process.env.DB_SSL === 'true' ? {
  //   rejectUnauthorized: true,
  //   ca: caCert || (process.env.DB_SSL_CA ? Buffer.from(process.env.DB_SSL_CA, 'utf8') : undefined)
  // } : undefined
});

const promisePool = pool.promise();

// Test the connection and log the host info
pool.getConnection((err, connection) => {
  if (err) {
    console.error('[DB] Connection failed:', err.message);
    return;
  }
  console.log(`[DB] Connected successfully to ${process.env.DB_HOST}:${process.env.DB_PORT || 3306} / database: "${process.env.DB_NAME}"`);
  connection.release();
});

module.exports = promisePool;

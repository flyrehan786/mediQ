const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const caPath = path.join(__dirname, '..', 'certs', 'ca.pem');
const hasCaFile = fs.existsSync(caPath);
const caCert = hasCaFile ? fs.readFileSync(caPath, 'utf8') : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'mysql-3b923478-mediqkafka.h.aivencloud.com',
  user: process.env.DB_USER || 'avnadmin',
  password: process.env.DB_PASSWORD || 'AVNS_WAuFyVL7egSZlkBmINt',
  database: process.env.DB_NAME || 'lab_management',
  port: process.env.DB_PORT || 27964,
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
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || 3306;
  const database = process.env.DB_NAME || 'lab_management';
  console.log(`[DB] Connected successfully to ${host}:${port} / database: "${database}"`);
  connection.release();
});

module.exports = promisePool;

const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
const env = require('./env');

const caPath = path.join(__dirname, '..', 'certs', 'ca.pem');
const hasCaFile = fs.existsSync(caPath);
const caCert = hasCaFile ? fs.readFileSync(caPath, 'utf8') : undefined;

const pool = mysql.createPool({
  host: env.db.host,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  port: env.db.port,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // ssl: env.db.ssl ? {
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
  console.log(`[DB] Connected successfully to ${env.db.host}:${env.db.port} / database: "${env.db.name}"`);
  connection.release();
});

module.exports = promisePool;

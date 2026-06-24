const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const caPath = path.join(__dirname, '..', 'certs', 'ca.pem');
const hasCaFile = fs.existsSync(caPath);
const caCert = hasCaFile ? fs.readFileSync(caPath, 'utf8') : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'lab_management',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ssl: process.env.DB_SSL === 'true' ? {
    rejectUnauthorized: true,
    ca: caCert || (process.env.DB_SSL_CA ? Buffer.from(process.env.DB_SSL_CA, 'utf8') : undefined)
  } : undefined
});

const promisePool = pool.promise();

module.exports = promisePool;

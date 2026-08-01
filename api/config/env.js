// Centralized access to every environment variable used across the API.
// Import this module instead of reading process.env directly elsewhere.
require('dotenv').config();

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  // Public URL of the frontend app, used to build links in emails (falls back to the
  // legacy FRONTEND_URL name for backwards compatibility).
  appUrl: process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:4200',

  db: {
    host: process.env.DB_HOST || 'mysql-3b923478-mediqkafka.h.aivencloud.com',
    user: process.env.DB_USER || 'avnadmin',
    password: process.env.DB_PASSWORD || '3b923478-mediqkafka',
    name: process.env.DB_NAME || 'lab_management',
    port: Number(process.env.DB_PORT) || 27964,
    ssl: process.env.DB_SSL === 'true'
  },

  jwt: {
    secret: process.env.JWT_SECRET || '03e2770a46e460eaa51f23188fe1ff7c3559d681e4af15166e529f518fddeef0e22ec41d9d3e8792f1fdd8e19374dc99',
    expiresIn: process.env.JWT_EXPIRE || '7d'
  },

  gemini: {
    apiKey: process.env.GEMINI_API_KEY
  },

  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    fromEmail: process.env.EMAIL_FROM || process.env.SMTP_USER,
    fromName: process.env.EMAIL_FROM_NAME || 'MediQ'
  }
};

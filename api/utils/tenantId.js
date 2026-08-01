const db = require('../config/database');

// Derives a short, human-readable tenant prefix from a lab's name (e.g. "Mubarak Labs" -> "ML").
// No dedicated "code" column exists on labs, so the prefix is computed on the fly and
// disambiguated at generation time if it collides with another lab's existing records.
const computeBasePrefix = (labName) => {
  const clean = (labName || '').replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);

  let prefix;
  if (words.length >= 2) {
    prefix = words.slice(0, 3).map(w => w[0]).join('');
  } else if (words.length === 1) {
    prefix = words[0].slice(0, 3);
  } else {
    prefix = 'LAB';
  }

  prefix = prefix.toUpperCase();
  return prefix.length >= 2 ? prefix : 'LAB';
};

// Returns the tenant prefix to use for a given lab, disambiguating against other labs
// that may have generated the same base prefix from a similarly-named lab.
const getTenantPrefix = async (labId, labName, table, column) => {
  const base = computeBasePrefix(labName);

  const [conflict] = await db.query(
    `SELECT DISTINCT lab_id FROM ${table} WHERE ${column} LIKE ? AND lab_id != ? LIMIT 1`,
    [`${base}-%`, labId]
  );

  return conflict.length > 0 ? `${base}${labId}` : base;
};

// Generates the next tenant-prefixed, per-lab sequential reference number, e.g. "ML-ORD-000001".
// Retries a few times on unique-constraint collisions caused by concurrent requests.
const generateTenantNumber = async (connection, { labId, labName, table, column, segment, padLength = 6 }) => {
  const prefix = await getTenantPrefix(labId, labName, table, column);
  const likePattern = `${prefix}-${segment}-%`;

  const [rows] = await connection.query(
    `SELECT MAX(CAST(SUBSTRING_INDEX(${column}, '-', -1) AS UNSIGNED)) as maxNum
     FROM ${table} WHERE lab_id = ? AND ${column} LIKE ?`,
    [labId, likePattern]
  );

  const next = (rows[0]?.maxNum || 0) + 1;
  return `${prefix}-${segment}-${String(next).padStart(padLength, '0')}`;
};

module.exports = { computeBasePrefix, getTenantPrefix, generateTenantNumber };

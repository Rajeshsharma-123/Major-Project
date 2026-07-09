const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool(config.db);

pool.on('error', (err) => {
  console.error('[DB] Unexpected idle-client error:', err.message);
});

/**
 * Execute a parameterized query against the shared connection pool.
 * @param {string} text - SQL statement
 * @param {Array} [params] - Bind parameters
 * @returns {Promise<import('pg').QueryResult>}
 */
async function query(text, params) {
  const start = Date.now();
  const result = await pool.query(text, params);
  const duration = Date.now() - start;

  if (config.nodeEnv === 'development') {
    console.log('[DB] query', { text: text.slice(0, 80), duration, rows: result.rowCount });
  }

  return result;
}

/**
 * Acquire a client for transactional work (BEGIN / COMMIT / ROLLBACK).
 * Caller must release the client when finished.
 */
async function getClient() {
  return pool.connect();
}

module.exports = { pool, query, getClient };

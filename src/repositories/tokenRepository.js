const { query, getClient } = require('../database/pool');

/**
 * Fetch a verified token row joined with its parent transaction and merchant.
 *
 * @param {string} tokenHash
 * @returns {Promise<object|null>}
 */
async function findTokenWithContext(tokenHash) {
  const { rows } = await query(
    `SELECT
        vt.id                AS token_id,
        vt.token_hash,
        vt.issued_at,
        vt.status            AS token_status,
        vt.consumed_at,
        t.id                 AS transaction_id,
        t.merchant_id,
        t.user_id,
        t.status             AS transaction_status,
        m.secret_key         AS merchant_secret_key,
        m.name               AS merchant_name,
        m.business_lat,
        m.business_lng
     FROM verified_tokens vt
     INNER JOIN transactions t ON t.id = vt.transaction_id
     INNER JOIN merchants m ON m.id = t.merchant_id
     WHERE vt.token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  return rows[0] || null;
}

/**
 * Atomically mark a pending token as consumed.
 * Uses UPDATE ... WHERE status = 'pending' so concurrent requests cannot double-consume.
 *
 * @param {string} tokenHash
 * @param {import('pg').PoolClient} [client] - Optional transactional client
 * @returns {Promise<{ consumed: boolean, token: object|null }>}
 */
async function consumeToken(tokenHash, client) {
  const sql = `
    UPDATE verified_tokens
       SET status = 'consumed',
           consumed_at = NOW(),
           updated_at = NOW()
     WHERE token_hash = $1
       AND status = 'pending'
     RETURNING id, transaction_id, token_hash, issued_at, status, consumed_at
  `;

  const executor = client || { query: (...args) => query(...args) };
  const { rows } = await executor.query(sql, [tokenHash]);

  return {
    consumed: rows.length > 0,
    token: rows[0] || null,
  };
}

/**
 * Check whether a token exists and has not been consumed.
 *
 * @param {string} tokenHash
 * @returns {Promise<{ available: boolean, token: object|null, reason: string|null }>}
 */
async function checkTokenAvailability(tokenHash) {
  const token = await findTokenWithContext(tokenHash);

  if (!token) {
    return { available: false, token: null, reason: 'TOKEN_NOT_FOUND' };
  }

  if (token.token_status === 'consumed') {
    return { available: false, token, reason: 'TOKEN_ALREADY_CONSUMED' };
  }

  if (token.token_status === 'expired') {
    return { available: false, token, reason: 'TOKEN_EXPIRED' };
  }

  if (token.token_status === 'revoked') {
    return { available: false, token, reason: 'TOKEN_REVOKED' };
  }

  if (token.token_status !== 'pending') {
    return { available: false, token, reason: 'TOKEN_INVALID_STATE' };
  }

  if (token.transaction_status !== 'completed') {
    return { available: false, token, reason: 'TRANSACTION_NOT_ELIGIBLE' };
  }

  return { available: true, token, reason: null };
}

module.exports = {
  findTokenWithContext,
  consumeToken,
  checkTokenAvailability,
  getClient,
};

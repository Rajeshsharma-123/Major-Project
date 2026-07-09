const config = require('../config');
const { generateTrustStampToken, verifyTokenSignature } = require('../crypto/trustStamp');
const {
  findTokenWithContext,
  checkTokenAvailability,
  consumeToken,
} = require('../repositories/tokenRepository');

/**
 * Resolve a merchant secret and mint a new TrustStamp for a transaction.
 * Intended for merchant-side or admin tooling — not exposed on the public gateway.
 *
 * @param {object} params
 * @param {string} params.merchantSecretKey
 * @param {string} params.transactionId
 * @param {Date} [params.issuedAt]
 * @returns {{ tokenHash: string, issuedAt: string }}
 */
function issueTrustStampToken({ merchantSecretKey, transactionId, issuedAt = new Date() }) {
  const tokenHash = generateTrustStampToken(merchantSecretKey, transactionId, issuedAt);

  return {
    tokenHash,
    issuedAt: issuedAt.toISOString(),
  };
}

/**
 * Full TrustStamp verification pipeline:
 *   1. Locate token in PostgreSQL
 *   2. Reject if already consumed / expired / revoked
 *   3. Recompute HMAC-SHA256 and compare in constant time
 *   4. Enforce optional TTL window
 *
 * @param {object} params
 * @param {string} params.tokenHash - TrustStamp presented by the reviewer
 * @param {string} params.transactionId - Transaction UUID from the submission payload
 * @param {string} params.issuedAt - ISO-8601 timestamp used when the token was minted
 * @returns {Promise<{
 *   valid: boolean,
 *   reason: string|null,
 *   tokenRecord: object|null,
 *   tokenTrustScore: number
 * }>}
 */
async function verifyTrustStampToken({ tokenHash, transactionId, issuedAt }) {
  const availability = await checkTokenAvailability(tokenHash);

  if (!availability.available) {
    return {
      valid: false,
      reason: availability.reason,
      tokenRecord: availability.token,
      tokenTrustScore: 0,
    };
  }

  const tokenRecord = availability.token;

  if (tokenRecord.transaction_id !== transactionId) {
    return {
      valid: false,
      reason: 'TRANSACTION_MISMATCH',
      tokenRecord,
      tokenTrustScore: 0,
    };
  }

  const dbIssuedAt = new Date(tokenRecord.issued_at).toISOString();
  const submittedIssuedAt = new Date(issuedAt).toISOString();

  if (dbIssuedAt !== submittedIssuedAt) {
    return {
      valid: false,
      reason: 'TIMESTAMP_MISMATCH',
      tokenRecord,
      tokenTrustScore: 0,
    };
  }

  const ttlMs = config.verification.tokenTtlMs;
  if (ttlMs > 0) {
    const ageMs = Date.now() - new Date(tokenRecord.issued_at).getTime();
    if (ageMs > ttlMs) {
      return {
        valid: false,
        reason: 'TOKEN_EXPIRED',
        tokenRecord,
        tokenTrustScore: 0,
      };
    }
  }

  const signatureValid = verifyTokenSignature(
    tokenRecord.merchant_secret_key,
    transactionId,
    issuedAt,
    tokenHash
  );

  if (!signatureValid) {
    return {
      valid: false,
      reason: 'INVALID_SIGNATURE',
      tokenRecord,
      tokenTrustScore: 0,
    };
  }

  return {
    valid: true,
    reason: null,
    tokenRecord,
    tokenTrustScore: 1.0,
  };
}

/**
 * Verify then atomically consume a TrustStamp.
 * The UPDATE uses a row-level guard (status = 'pending') to prevent race conditions.
 *
 * @param {object} params
 * @param {string} params.tokenHash
 * @param {string} params.transactionId
 * @param {string} params.issuedAt
 * @param {import('pg').PoolClient} [params.client]
 * @returns {Promise<{
 *   success: boolean,
 *   reason: string|null,
 *   tokenRecord: object|null,
 *   tokenTrustScore: number
 * }>}
 */
async function verifyAndConsumeTrustStamp({ tokenHash, transactionId, issuedAt, client }) {
  const verification = await verifyTrustStampToken({ tokenHash, transactionId, issuedAt });

  if (!verification.valid) {
    return {
      success: false,
      reason: verification.reason,
      tokenRecord: verification.tokenRecord,
      tokenTrustScore: 0,
    };
  }

  const { consumed, token } = await consumeToken(tokenHash, client);

  if (!consumed) {
    return {
      success: false,
      reason: 'TOKEN_ALREADY_CONSUMED',
      tokenRecord: verification.tokenRecord,
      tokenTrustScore: 0,
    };
  }

  const tokenRecord = await findTokenWithContext(tokenHash);

  return {
    success: true,
    reason: null,
    tokenRecord,
    tokenTrustScore: 1.0,
  };
}

module.exports = {
  issueTrustStampToken,
  verifyTrustStampToken,
  verifyAndConsumeTrustStamp,
};

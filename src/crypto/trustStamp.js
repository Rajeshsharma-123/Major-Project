const crypto = require('crypto');

const HMAC_ALGORITHM = 'sha256';
const TOKEN_HEX_LENGTH = 64;

/**
 * Canonical payload binding a TrustStamp to a specific transaction moment.
 * Format is deterministic so merchant POS systems and this gateway agree on input.
 *
 * @param {string} transactionId - UUID of the purchase transaction
 * @param {Date|string|number} timestamp - Token issuance instant
 * @returns {string}
 */
function buildTokenPayload(transactionId, timestamp) {
  const isoTimestamp =
    timestamp instanceof Date ? timestamp.toISOString() : new Date(timestamp).toISOString();

  return `${transactionId}:${isoTimestamp}`;
}

/**
 * Generate a TrustStamp token using HMAC-SHA256.
 *
 * TrustStamp = HMAC-SHA256(merchantSecretKey, transactionId + ":" + timestampISO)
 *
 * @param {string} merchantSecretKey - Merchant-specific signing secret
 * @param {string} transactionId - UUID of the transaction
 * @param {Date|string|number} timestamp - Issuance timestamp
 * @returns {string} 64-character lowercase hex digest
 */
function generateTrustStampToken(merchantSecretKey, transactionId, timestamp) {
  if (!merchantSecretKey || !transactionId || timestamp == null) {
    throw new Error('merchantSecretKey, transactionId, and timestamp are required');
  }

  const payload = buildTokenPayload(transactionId, timestamp);

  return crypto.createHmac(HMAC_ALGORITHM, merchantSecretKey).update(payload).digest('hex');
}

/**
 * Cryptographically verify a TrustStamp signature (no database lookup).
 * Uses constant-time comparison to mitigate timing side-channels.
 *
 * @param {string} merchantSecretKey
 * @param {string} transactionId
 * @param {Date|string|number} timestamp
 * @param {string} providedToken
 * @returns {boolean}
 */
function verifyTokenSignature(merchantSecretKey, transactionId, timestamp, providedToken) {
  if (!providedToken || typeof providedToken !== 'string') {
    return false;
  }

  const expected = generateTrustStampToken(merchantSecretKey, transactionId, timestamp);

  if (providedToken.length !== TOKEN_HEX_LENGTH || expected.length !== TOKEN_HEX_LENGTH) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(
      Buffer.from(providedToken, 'hex'),
      Buffer.from(expected, 'hex')
    );
  } catch {
    return false;
  }
}

module.exports = {
  HMAC_ALGORITHM,
  TOKEN_HEX_LENGTH,
  buildTokenPayload,
  generateTrustStampToken,
  verifyTokenSignature,
};

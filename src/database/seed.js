const { pool } = require('./pool');
const { generateTrustStampToken } = require('../crypto/trustStamp');

/**
 * Development seed data for local testing.
 * Provides one merchant, user, transaction, and a pending TrustStamp token.
 */
async function seed() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const merchantSecret = 'dev-merchant-secret-key-change-in-production';
    let merchantId;
    let secretKey;

    const existingMerchant = await client.query(
      `SELECT id, secret_key FROM merchants WHERE name = $1 LIMIT 1`,
      ['Demo Coffee House']
    );

    if (existingMerchant.rows.length > 0) {
      merchantId = existingMerchant.rows[0].id;
      secretKey = existingMerchant.rows[0].secret_key;
    } else {
      const merchantResult = await client.query(
        `INSERT INTO merchants (name, business_lat, business_lng, secret_key, address)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, secret_key`,
        ['Demo Coffee House', 27.71724530, 85.32401440, merchantSecret, 'Kathmandu, Nepal']
      );
      merchantId = merchantResult.rows[0].id;
      secretKey = merchantResult.rows[0].secret_key;
    }

    const userResult = await client.query(
      `INSERT INTO users (email, username)
       VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET username = EXCLUDED.username
       RETURNING id`,
      ['reviewer@example.com', 'demo_reviewer']
    );
    const userId = userResult.rows[0].id;

    const txnResult = await client.query(
      `INSERT INTO transactions (merchant_id, user_id, external_ref, amount, currency)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (merchant_id, external_ref) DO UPDATE SET amount = EXCLUDED.amount
       RETURNING id`,
      [merchantId, userId, 'TXN-DEMO-001', 12.50, 'USD']
    );
    const transactionId = txnResult.rows[0].id;

    const issuedAt = new Date();
    const tokenHash = generateTrustStampToken(secretKey, transactionId, issuedAt);

    await client.query(
      `INSERT INTO verified_tokens (transaction_id, token_hash, issued_at, status)
       VALUES ($1, $2, $3, 'pending')
       ON CONFLICT (token_hash) DO NOTHING`,
      [transactionId, tokenHash, issuedAt]
    );

    await client.query('COMMIT');

    console.log('[seed] Development data ready:');
    console.log('  merchant_id    :', merchantId);
    console.log('  user_id        :', userId);
    console.log('  transaction_id :', transactionId);
    console.log('  token_hash     :', tokenHash);
    console.log('  issued_at      :', issuedAt.toISOString());
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});

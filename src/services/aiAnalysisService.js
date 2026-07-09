const config = require('../config');

const AI_REQUEST_TIMEOUT_MS = parseInt(process.env.AI_REQUEST_TIMEOUT_MS, 10) || 10_000;

/**
 * Call Rahul's Python AI microservice for NLP and behavioral trust scores.
 * Uses native fetch (Node 18+) — non-blocking HTTP I/O on the event loop.
 *
 * @param {object} params
 * @param {string} params.reviewText
 * @param {string} [params.transactionId]
 * @param {string} [params.userId]
 * @returns {Promise<{ nlpTrustScore: number, behavioralTrustScore: number, raw: object }>}
 */
async function analyzeReviewText({ reviewText, transactionId, userId }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(config.aiMicroserviceUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: reviewText,
        metadata: {
          transaction_id: transactionId,
          user_id: userId,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`AI service responded with status ${response.status}`);
    }

    const data = await response.json();

    const nlpTrustScore = normalizeScore(data.nlp_trust_score ?? data.nlpTrustScore);
    const behavioralTrustScore = normalizeScore(
      data.behavioral_trust_score ?? data.behavioralTrustScore
    );

    return { nlpTrustScore, behavioralTrustScore, raw: data };
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Number(Math.min(Math.max(num, 0), 1).toFixed(4));
}

module.exports = { analyzeReviewText, AI_REQUEST_TIMEOUT_MS };

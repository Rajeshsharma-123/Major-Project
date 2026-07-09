const { findTokenWithContext } = require('../repositories/tokenRepository');
const { createReview } = require('../repositories/reviewRepository');
const { verifyAndConsumeTrustStamp } = require('./tokenService');
const { evaluateGeolocationTrust } = require('./geolocationService');
const { analyzeReviewText } = require('./aiAnalysisService');
const { aggregateVerificationScore } = require('./verificationScorer');

/**
 * Orchestrate multi-factor review verification concurrently.
 *
 * Non-blocking design:
 *   - Node.js schedules DB I/O, HTTP I/O, and CPU work on the event loop.
 *   - Promise.all() runs token consumption, geo scoring, and AI analysis in parallel.
 *   - No worker threads or blocking sync I/O are used for network/database calls.
 *
 * @param {object} payload
 * @returns {Promise<object>}
 */
async function orchestrateReviewVerification(payload) {
  const {
    userId,
    transactionId,
    tokenHash,
    issuedAt,
    reviewText,
    submissionCoordinates,
  } = payload;

  const tokenContext = await findTokenWithContext(tokenHash);

  if (!tokenContext) {
    return {
      success: false,
      verificationStatus: 'rejected',
      reason: 'TOKEN_NOT_FOUND',
      review: null,
    };
  }

  const merchantCoordinates = [
    Number(tokenContext.business_lat),
    Number(tokenContext.business_lng),
  ];

  const [tokenResult, geoResult, aiResult] = await Promise.all([
    verifyAndConsumeTrustStamp({ tokenHash, transactionId, issuedAt }),
    Promise.resolve(
      evaluateGeolocationTrust({ submissionCoordinates, merchantCoordinates })
    ),
    analyzeReviewText({ reviewText, transactionId, userId }).catch((err) => ({
      error: err.message,
      nlpTrustScore: 0,
      behavioralTrustScore: 0,
    })),
  ]);

  const rejectionReasons = [];

  if (!tokenResult.success) {
    rejectionReasons.push(tokenResult.reason);
  }

  if (!geoResult.valid) {
    rejectionReasons.push(geoResult.reason);
  }

  if (aiResult.error) {
    rejectionReasons.push(`AI_ANALYSIS_FAILED: ${aiResult.error}`);
  }

  const tokenTrustScore = tokenResult.tokenTrustScore;
  const geoTrustScore = geoResult.geoTrustScore ?? 0;
  const nlpTrustScore = aiResult.nlpTrustScore ?? 0;
  const behavioralTrustScore = aiResult.behavioralTrustScore ?? 0;

  const aggregation = aggregateVerificationScore({
    tokenTrustScore,
    geoTrustScore,
    nlpTrustScore,
    behavioralTrustScore,
  });

  const hardFailure = rejectionReasons.length > 0;
  const verificationStatus =
    !hardFailure && aggregation.passed ? 'approved' : 'rejected';

  const review = await createReview({
    userId,
    merchantId: tokenContext.merchant_id,
    transactionId,
    verifiedTokenId: tokenContext.token_id,
    reviewText,
    submissionLat: submissionCoordinates[0],
    submissionLng: submissionCoordinates[1],
    distanceOffsetMeters: geoResult.distanceOffsetMeters,
    tokenTrustScore,
    geoTrustScore,
    nlpTrustScore,
    behavioralTrustScore,
    ultimateVerificationScore: aggregation.ultimateVerificationScore,
    verificationStatus,
    rejectionReason: hardFailure
      ? rejectionReasons.join('; ')
      : verificationStatus === 'rejected'
        ? `SCORE_BELOW_THRESHOLD (${aggregation.ultimateVerificationScore})`
        : null,
  });

  return {
    success: verificationStatus === 'approved',
    verificationStatus,
    reason: review.rejection_reason,
    review,
    factors: {
      token: tokenResult,
      geo: geoResult,
      ai: aiResult,
      aggregation,
    },
  };
}

module.exports = { orchestrateReviewVerification };

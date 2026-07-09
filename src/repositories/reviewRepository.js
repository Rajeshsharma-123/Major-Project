const { query } = require('../database/pool');

/**
 * Persist a completed review verification outcome.
 *
 * @param {object} review
 * @returns {Promise<object>}
 */
async function createReview(review) {
  const { rows } = await query(
    `INSERT INTO reviews (
        user_id,
        merchant_id,
        transaction_id,
        verified_token_id,
        review_text,
        submission_lat,
        submission_lng,
        distance_offset_meters,
        token_trust_score,
        geo_trust_score,
        nlp_trust_score,
        behavioral_trust_score,
        ultimate_verification_score,
        verification_status,
        rejection_reason
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      review.userId,
      review.merchantId,
      review.transactionId,
      review.verifiedTokenId,
      review.reviewText,
      review.submissionLat,
      review.submissionLng,
      review.distanceOffsetMeters,
      review.tokenTrustScore,
      review.geoTrustScore,
      review.nlpTrustScore,
      review.behavioralTrustScore,
      review.ultimateVerificationScore,
      review.verificationStatus,
      review.rejectionReason || null,
    ]
  );

  return rows[0];
}

/**
 * Fetch a review by primary key.
 *
 * @param {string} reviewId
 * @returns {Promise<object|null>}
 */
async function findReviewById(reviewId) {
  const { rows } = await query(`SELECT * FROM reviews WHERE id = $1 LIMIT 1`, [reviewId]);
  return rows[0] || null;
}

module.exports = { createReview, findReviewById };

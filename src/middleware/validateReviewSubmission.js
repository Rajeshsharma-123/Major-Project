const { validateCoordinateArray } = require('../geo/haversine');

function validateReviewSubmission(req, res, next) {
  const {
    userId,
    transactionId,
    tokenHash,
    issuedAt,
    reviewText,
    submissionCoordinates,
  } = req.body || {};

  const errors = [];

  if (!userId || typeof userId !== 'string') {
    errors.push('userId is required');
  }

  if (!transactionId || typeof transactionId !== 'string') {
    errors.push('transactionId is required');
  }

  if (!tokenHash || typeof tokenHash !== 'string' || tokenHash.length !== 64) {
    errors.push('tokenHash must be a 64-character hex TrustStamp');
  }

  if (!issuedAt || Number.isNaN(Date.parse(issuedAt))) {
    errors.push('issuedAt must be a valid ISO-8601 timestamp');
  }

  if (!reviewText || typeof reviewText !== 'string' || reviewText.trim().length < 10) {
    errors.push('reviewText must be at least 10 characters');
  }

  const coordValidation = validateCoordinateArray(submissionCoordinates, 'submissionCoordinates');
  if (!coordValidation.valid) {
    errors.push(coordValidation.reason);
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: 'VALIDATION_ERROR',
      details: errors,
    });
  }

  return next();
}

module.exports = { validateReviewSubmission };

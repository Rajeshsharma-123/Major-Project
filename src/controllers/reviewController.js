const crypto = require('crypto');
const { orchestrateReviewVerification } = require('../services/reviewOrchestrationService');
const { findReviewById } = require('../repositories/reviewRepository');

const processingSubmissions = new Map();

/**
 * POST /api/v1/reviews/submit
 *
 * Returns HTTP 202 immediately and processes verification on the event loop.
 * This prevents the HTTP handler from blocking while waiting on DB + AI I/O.
 */
async function submitReview(req, res) {
  const payload = {
    userId: req.body.userId,
    transactionId: req.body.transactionId,
    tokenHash: req.body.tokenHash,
    issuedAt: req.body.issuedAt,
    reviewText: req.body.reviewText.trim(),
    submissionCoordinates: req.body.submissionCoordinates,
  };

  const submissionId = crypto.randomUUID();

  processingSubmissions.set(submissionId, { status: 'processing', startedAt: new Date().toISOString() });

  res.status(202).json({
    success: true,
    submissionId,
    status: 'processing',
    message: 'Review verification started asynchronously',
  });

  setImmediate(() => {
    orchestrateReviewVerification(payload)
      .then((result) => {
        processingSubmissions.set(submissionId, {
          status: result.verificationStatus,
          reviewId: result.review?.id || null,
          reason: result.reason,
          completedAt: new Date().toISOString(),
        });
      })
      .catch((err) => {
        console.error('[orchestration] Unhandled failure:', err.message);
        processingSubmissions.set(submissionId, {
          status: 'failed',
          reason: err.message,
          completedAt: new Date().toISOString(),
        });
      });
  });
}

/**
 * GET /api/v1/reviews/submissions/:submissionId
 * Poll async processing status after a 202 response.
 */
function getSubmissionStatus(req, res) {
  const { submissionId } = req.params;
  const status = processingSubmissions.get(submissionId);

  if (!status) {
    return res.status(404).json({
      success: false,
      error: 'SUBMISSION_NOT_FOUND',
    });
  }

  return res.json({ success: true, submissionId, ...status });
}

/**
 * GET /api/v1/reviews/:reviewId
 */
async function getReview(req, res, next) {
  try {
    const review = await findReviewById(req.params.reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        error: 'REVIEW_NOT_FOUND',
      });
    }

    return res.json({ success: true, review });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  submitReview,
  getSubmissionStatus,
  getReview,
};

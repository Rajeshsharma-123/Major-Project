const express = require('express');
const { validateReviewSubmission } = require('../middleware/validateReviewSubmission');
const {
  submitReview,
  getSubmissionStatus,
  getReview,
} = require('../controllers/reviewController');

const router = express.Router();

router.post('/submit', validateReviewSubmission, submitReview);
router.get('/submissions/:submissionId', getSubmissionStatus);
router.get('/:reviewId', getReview);

module.exports = router;

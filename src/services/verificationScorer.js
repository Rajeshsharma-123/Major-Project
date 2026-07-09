const config = require('../config');

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Aggregate individual factor scores into a weighted ultimate verification score.
 *
 * @param {object} factors
 * @param {number} factors.tokenTrustScore
 * @param {number} factors.geoTrustScore
 * @param {number} factors.nlpTrustScore
 * @param {number} factors.behavioralTrustScore
 * @returns {{
 *   ultimateVerificationScore: number,
 *   passed: boolean,
 *   breakdown: object
 * }}
 */
function aggregateVerificationScore({
  tokenTrustScore,
  geoTrustScore,
  nlpTrustScore,
  behavioralTrustScore,
}) {
  const weights = config.verification;

  const weighted = {
    token: Number((weights.tokenWeight * tokenTrustScore).toFixed(4)),
    geo: Number((weights.geoWeight * geoTrustScore).toFixed(4)),
    nlp: Number((weights.nlpWeight * nlpTrustScore).toFixed(4)),
    behavioral: Number((weights.behavioralWeight * behavioralTrustScore).toFixed(4)),
  };

  const ultimateVerificationScore = Number(
    clamp(weighted.token + weighted.geo + weighted.nlp + weighted.behavioral, 0, 1).toFixed(4)
  );

  return {
    ultimateVerificationScore,
    passed: ultimateVerificationScore >= weights.passThreshold,
    breakdown: {
      tokenTrustScore,
      geoTrustScore,
      nlpTrustScore,
      behavioralTrustScore,
      weights: {
        token: weights.tokenWeight,
        geo: weights.geoWeight,
        nlp: weights.nlpWeight,
        behavioral: weights.behavioralWeight,
      },
      weightedContributions: weighted,
      passThreshold: weights.passThreshold,
    },
  };
}

module.exports = { aggregateVerificationScore };

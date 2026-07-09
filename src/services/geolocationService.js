const config = require('../config');
const { validateCoordinateArray, haversineDistanceMeters } = require('../geo/haversine');

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Convert distance into a normalized trust score.
 * - Distance <= threshold -> score approaches 1.0
 * - Distance > threshold  -> score degrades toward 0.0
 *
 * @param {number} distanceMeters
 * @param {number} maxAllowedDistanceMeters
 * @returns {number}
 */
function distanceToGeoTrustScore(distanceMeters, maxAllowedDistanceMeters) {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    return 0;
  }

  if (!Number.isFinite(maxAllowedDistanceMeters) || maxAllowedDistanceMeters <= 0) {
    return 0;
  }

  const score = 1 - distanceMeters / maxAllowedDistanceMeters;
  return Number(clamp(score, 0, 1).toFixed(4));
}

/**
 * Validate coordinates and evaluate geospatial trust.
 *
 * @param {object} params
 * @param {[number, number]} params.submissionCoordinates
 * @param {[number, number]} params.merchantCoordinates
 * @param {number} [params.maxAllowedDistanceMeters]
 * @returns {{
 *   valid: boolean,
 *   reason: string|null,
 *   distanceOffsetMeters: number|null,
 *   geoTrustScore: number
 * }}
 */
function evaluateGeolocationTrust({
  submissionCoordinates,
  merchantCoordinates,
  maxAllowedDistanceMeters = config.verification.maxAllowedDistanceMeters,
}) {
  const submissionValidation = validateCoordinateArray(submissionCoordinates, 'submissionCoordinates');
  if (!submissionValidation.valid) {
    return {
      valid: false,
      reason: submissionValidation.reason,
      distanceOffsetMeters: null,
      geoTrustScore: 0,
    };
  }

  const merchantValidation = validateCoordinateArray(merchantCoordinates, 'merchantCoordinates');
  if (!merchantValidation.valid) {
    return {
      valid: false,
      reason: merchantValidation.reason,
      distanceOffsetMeters: null,
      geoTrustScore: 0,
    };
  }

  const distanceOffsetMeters = Number(
    haversineDistanceMeters(submissionCoordinates, merchantCoordinates).toFixed(2)
  );

  const geoTrustScore = distanceToGeoTrustScore(distanceOffsetMeters, maxAllowedDistanceMeters);

  return {
    valid: true,
    reason: null,
    distanceOffsetMeters,
    geoTrustScore,
  };
}

module.exports = {
  distanceToGeoTrustScore,
  evaluateGeolocationTrust,
};

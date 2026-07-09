const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function isFiniteNumber(value) {
  return Number.isFinite(value) && typeof value === 'number';
}

/**
 * Validate a coordinate tuple [latitude, longitude].
 *
 * @param {unknown} coords
 * @param {string} label
 * @returns {{ valid: boolean, reason: string|null, latitude?: number, longitude?: number }}
 */
function validateCoordinateArray(coords, label = 'coordinates') {
  if (!Array.isArray(coords) || coords.length !== 2) {
    return {
      valid: false,
      reason: `${label} must be [latitude, longitude]`,
    };
  }

  const [latitude, longitude] = coords;

  if (!isFiniteNumber(latitude) || !isFiniteNumber(longitude)) {
    return {
      valid: false,
      reason: `${label} values must be finite numbers`,
    };
  }

  if (latitude < -90 || latitude > 90) {
    return {
      valid: false,
      reason: `${label} latitude must be between -90 and 90`,
    };
  }

  if (longitude < -180 || longitude > 180) {
    return {
      valid: false,
      reason: `${label} longitude must be between -180 and 180`,
    };
  }

  return {
    valid: true,
    reason: null,
    latitude,
    longitude,
  };
}

/**
 * Compute great-circle distance between two points in meters.
 *
 * @param {[number, number]} pointA - [latitude, longitude]
 * @param {[number, number]} pointB - [latitude, longitude]
 * @returns {number}
 */
function haversineDistanceMeters(pointA, pointB) {
  const aValidation = validateCoordinateArray(pointA, 'pointA');
  if (!aValidation.valid) {
    throw new Error(aValidation.reason);
  }

  const bValidation = validateCoordinateArray(pointB, 'pointB');
  if (!bValidation.valid) {
    throw new Error(bValidation.reason);
  }

  const lat1 = toRadians(aValidation.latitude);
  const lon1 = toRadians(aValidation.longitude);
  const lat2 = toRadians(bValidation.latitude);
  const lon2 = toRadians(bValidation.longitude);

  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

module.exports = {
  EARTH_RADIUS_METERS,
  validateCoordinateArray,
  haversineDistanceMeters,
};

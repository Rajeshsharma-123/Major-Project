const { generateTrustStampToken } = require('./src/crypto/trustStamp');
const secret = 'kathmandu-test-secret-key-for-postman';
const txnId = 'b0000000-0000-4000-8000-000000000001';
const issuedAt = '2026-07-07T04:00:00.000Z';
console.log(generateTrustStampToken(secret, txnId, issuedAt));
const { haversineDistanceMeters } = require('./src/geo/haversine');
console.log('distance', haversineDistanceMeters([28.2096, 83.9856], [27.7172, 85.3240]).toFixed(2));

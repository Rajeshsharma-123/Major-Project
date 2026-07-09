require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    database: process.env.DB_NAME || 'anti_fraud_reviews',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  },

  verification: {
    tokenTtlMs: parseInt(process.env.TOKEN_TTL_MS, 10) || 86_400_000,
    tokenWeight: parseFloat(process.env.TOKEN_TRUST_WEIGHT) || 0.30,
    geoWeight: parseFloat(process.env.GEO_TRUST_WEIGHT) || 0.25,
    nlpWeight: parseFloat(process.env.NLP_TRUST_WEIGHT) || 0.25,
    behavioralWeight: parseFloat(process.env.BEHAVIORAL_TRUST_WEIGHT) || 0.20,
    passThreshold: parseFloat(process.env.VERIFICATION_PASS_THRESHOLD) || 0.70,
    maxAllowedDistanceMeters: parseInt(process.env.MAX_ALLOWED_DISTANCE_METERS, 10) || 500,
  },

  aiMicroserviceUrl: process.env.AI_MICROSERVICE_URL || 'http://localhost:8000/api/v1/analyze-text',
};

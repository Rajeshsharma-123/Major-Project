const express = require('express');
const reviewRoutes = require('./routes/reviews');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(express.json({ limit: '32kb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'anti-fraud-review-gateway' });
});

app.use('/api/v1/reviews', reviewRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'NOT_FOUND' });
});

app.use(errorHandler);

module.exports = app;

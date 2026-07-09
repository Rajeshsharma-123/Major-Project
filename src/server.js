const app = require('./app');
const config = require('./config');
const { pool } = require('./database/pool');

async function startServer() {
  try {
    await pool.query('SELECT 1');
    console.log('[server] PostgreSQL connection verified');
  } catch (err) {
    console.error('[server] PostgreSQL connection failed:', err.message);
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`[server] Anti-Fraud Review Gateway listening on port ${config.port}`);
    console.log(`[server] POST http://localhost:${config.port}/api/v1/reviews/submit`);
  });
}

startServer();

require('dotenv').config();

const app = require('./app');
const stalledDealsJob = require('./jobs/stalledDealsJob');
const db = require('./config/database');

const PORT = process.env.PORT || 3000;

async function main() {
  await db.query('SELECT 1');
  console.log('[db] Connected');

  stalledDealsJob.start();

  app.listen(PORT, () => {
    console.log(`[server] Listening on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('[startup] Fatal error:', err);
  process.exit(1);
});

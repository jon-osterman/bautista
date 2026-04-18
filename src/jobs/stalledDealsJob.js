const cron = require('node-cron');
const { processStalledDeals } = require('../services/stalledDealsService');

// Run every day at 9 AM
function start() {
  cron.schedule('0 9 * * *', async () => {
    console.log('[job] Running stalled deals check...');
    try {
      await processStalledDeals();
      console.log('[job] Stalled deals check complete');
    } catch (err) {
      console.error('[job] Stalled deals check failed:', err);
    }
  });
  console.log('[job] Stalled deals cron scheduled (daily at 09:00)');
}

module.exports = { start };

const dealModel = require('../models/deal');
const llmService = require('./llmService');
const messaging = require('./messagingService');
const escalationService = require('./escalationService');

const CUSTOMER_NOTIFY_STAGES = new Set(['docs_requested', 'permits_submitted', 'pto_submitted']);
const AM_NOTIFY_STAGES = new Set([
  'design_started',
  'permits_submitted',
  'install_scheduled',
  'pto_submitted',
]);

async function processStalledDeals() {
  const stalledDeals = await dealModel.findStalled();
  console.log(`[stalled] Found ${stalledDeals.length} stalled deal(s)`);

  for (const deal of stalledDeals) {
    await processDeal(deal);
  }
}

async function processDeal(deal) {
  const notifyCustomer = CUSTOMER_NOTIFY_STAGES.has(deal.current_stage);
  const notifyAM = AM_NOTIFY_STAGES.has(deal.current_stage);

  if (notifyCustomer) {
    const msg = await llmService.generateStalledCustomerMessage(deal);
    await messaging.sendToCustomer({ deal, body: msg, message_type: 'stall_customer_nudge' });
    await dealModel.touchCustomerUpdate(deal.id);
  }

  if (notifyAM) {
    await escalationService.escalate(deal);
  }
}

module.exports = { processStalledDeals };

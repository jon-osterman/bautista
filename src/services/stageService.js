const dealModel = require('../models/deal');
const llmService = require('./llmService');
const messaging = require('./messagingService');

async function transitionStage(dealId, newStage, changedBy = 'system') {
  const deal = await dealModel.findById(dealId);
  if (!deal) throw new Error(`Deal ${dealId} not found`);

  if (!dealModel.STAGES.includes(newStage)) {
    throw new Error(`Invalid stage: ${newStage}`);
  }

  const updated = await dealModel.updateStage(dealId, newStage, changedBy);

  const message = await llmService.generateStageUpdateMessage(updated, newStage);

  await messaging.sendToCustomer({
    deal: updated,
    body: message,
    message_type: 'stage_update',
  });

  await dealModel.touchCustomerUpdate(dealId);

  console.log(`[stage] Deal ${dealId}: ${deal.current_stage} → ${newStage}`);

  return updated;
}

module.exports = { transitionStage };

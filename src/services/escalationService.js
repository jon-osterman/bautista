const dealModel = require('../models/deal');
const messaging = require('./messagingService');
const llmService = require('./llmService');

const ESCALATION_SEQUENCE = ['none', 'L1', 'L2', 'L3'];

function nextLevel(current) {
  const idx = ESCALATION_SEQUENCE.indexOf(current);
  return idx < ESCALATION_SEQUENCE.length - 1
    ? ESCALATION_SEQUENCE[idx + 1]
    : 'L3';
}

async function shouldEscalate(deal) {
  const level = deal.escalation_level;
  const updatedAt = deal.escalation_updated_at ? new Date(deal.escalation_updated_at) : null;
  const hoursSince = updatedAt ? (Date.now() - updatedAt.getTime()) / 3600000 : Infinity;

  if (level === 'none') return true;
  if (level === 'L1' && hoursSince >= 48) return true;
  if (level === 'L2' && hoursSince >= 72) return true;
  return false;
}

async function escalate(deal) {
  if (!(await shouldEscalate(deal))) return null;

  const newLevel = nextLevel(deal.escalation_level);
  const updated = await dealModel.updateEscalation(deal.id, newLevel);

  const amMessage = await llmService.generateStalledAMMessage(updated);

  // Always nudge account manager
  await messaging.sendToAccountManager({
    deal: updated,
    body: amMessage,
    message_type: `escalation_${newLevel}`,
  });

  await dealModel.touchInternalNudge(deal.id);

  // L3: also alert sales rep
  if (newLevel === 'L3' && updated.sales_rep_phone) {
    const label = llmService.STAGE_LABELS[updated.current_stage] || updated.current_stage;
    const salesRepMsg = `ESCALATION L3: ${updated.customer_name}'s deal has been stuck at "${label}" and requires immediate attention.`;
    await messaging.sendToSalesRep({
      deal: updated,
      body: salesRepMsg,
      message_type: 'escalation_L3_sales_rep',
    });
  }

  console.log(`[escalation] Deal ${deal.id} escalated to ${newLevel}`);
  return newLevel;
}

module.exports = { escalate };

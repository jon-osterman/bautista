const dealModel = require('../models/deal');
const messageModel = require('../models/message');
const llmService = require('./llmService');
const messaging = require('./messagingService');

const HUMAN_ESCALATION_TYPES = new Set(['legal', 'cancellation', 'payment']);
const AM_ALERT_TYPES = new Set(['complaint']);

async function handleInbound({ from, body, channel = 'sms' }) {
  const deal = await dealModel.findByCustomerPhone(from);

  if (!deal) {
    console.warn(`[inbound] No deal found for phone ${from}`);
    return null;
  }

  // Log the inbound message
  await messageModel.log({
    deal_id: deal.id,
    direction: 'inbound',
    channel,
    from_number: from,
    to_number: channel === 'whatsapp'
      ? process.env.TWILIO_FROM_WHATSAPP
      : process.env.TWILIO_FROM_SMS,
    body,
    message_type: 'customer_message',
  });

  const classification = await llmService.classifyInboundMessage(body);
  console.log(`[inbound] Deal ${deal.id} — classified as: ${classification}`);

  const reply = await llmService.generateInboundReply(deal, classification);

  await messaging.sendToCustomer({ deal, body: reply, message_type: `inbound_reply_${classification}` });

  if (HUMAN_ESCALATION_TYPES.has(classification)) {
    const alertMsg = `URGENT: Customer ${deal.customer_name} sent a "${classification}" message. Manual review required immediately. Msg: "${body.slice(0, 100)}"`;
    await messaging.sendToAccountManager({ deal, body: alertMsg, message_type: 'human_escalation_alert' });
    if (deal.sales_rep_phone) {
      await messaging.sendToSalesRep({ deal, body: alertMsg, message_type: 'human_escalation_alert' });
    }
    console.log(`[inbound] Deal ${deal.id} — human escalation triggered (${classification})`);
  } else if (AM_ALERT_TYPES.has(classification)) {
    const alertMsg = `Customer ${deal.customer_name} submitted a complaint: "${body.slice(0, 120)}"`;
    await messaging.sendToAccountManager({ deal, body: alertMsg, message_type: 'complaint_alert' });
  }

  return { classification, reply };
}

module.exports = { handleInbound };

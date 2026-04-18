const { client, FROM } = require('../config/twilio');
const messageModel = require('../models/message');

async function send({ deal, to, body, message_type }) {
  const channel = deal.channel || 'sms';
  const from = FROM[channel];

  const formattedTo = channel === 'whatsapp' && !to.startsWith('whatsapp:')
    ? `whatsapp:${to}`
    : to;
  const formattedFrom = channel === 'whatsapp' && !from.startsWith('whatsapp:')
    ? `whatsapp:${from}`
    : from;

  let twilioSid = null;
  try {
    const msg = await client.messages.create({
      from: formattedFrom,
      to: formattedTo,
      body,
    });
    twilioSid = msg.sid;
  } catch (err) {
    console.error(`[messaging] Failed to send to ${to}:`, err.message);
  }

  await messageModel.log({
    deal_id: deal.id,
    direction: 'outbound',
    channel,
    from_number: from,
    to_number: to,
    body,
    message_type,
    twilio_sid: twilioSid,
  });

  return twilioSid;
}

async function sendToCustomer({ deal, body, message_type }) {
  return send({ deal, to: deal.customer_phone, body, message_type });
}

async function sendToAccountManager({ deal, body, message_type }) {
  return send({ deal, to: deal.account_manager_phone, body, message_type });
}

async function sendToSalesRep({ deal, body, message_type }) {
  if (!deal.sales_rep_phone) {
    console.warn(`[messaging] No sales_rep_phone set for deal ${deal.id}`);
    return null;
  }
  return send({ deal, to: deal.sales_rep_phone, body, message_type });
}

module.exports = {
  send,
  sendToCustomer,
  sendToAccountManager,
  sendToSalesRep,
};

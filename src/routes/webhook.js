const express = require('express');
const twilio = require('twilio');
const inboundService = require('../services/inboundService');

const router = express.Router();

// POST /webhook/inbound — Twilio inbound message webhook
router.post('/inbound', async (req, res) => {
  // Validate Twilio signature in production
  if (process.env.NODE_ENV === 'production') {
    const signature = req.headers['x-twilio-signature'];
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    const valid = twilio.validateRequest(
      process.env.TWILIO_AUTH_TOKEN,
      signature,
      url,
      req.body
    );
    if (!valid) {
      return res.status(403).send('Forbidden');
    }
  }

  const from = req.body.From || '';
  const body = req.body.Body || '';

  // Normalize WhatsApp prefix
  const normalizedFrom = from.startsWith('whatsapp:') ? from.replace('whatsapp:', '') : from;
  const channel = from.startsWith('whatsapp:') ? 'whatsapp' : 'sms';

  if (!normalizedFrom || !body) {
    return res.status(400).send('Missing From or Body');
  }

  try {
    await inboundService.handleInbound({ from: normalizedFrom, body, channel });
  } catch (err) {
    console.error('[webhook] Error handling inbound message:', err);
  }

  // Always respond with empty TwiML so Twilio doesn't retry
  res.set('Content-Type', 'text/xml');
  res.send('<Response></Response>');
});

module.exports = router;

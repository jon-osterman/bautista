const twilio = require('twilio');

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const FROM = {
  sms: process.env.TWILIO_FROM_SMS,
  whatsapp: process.env.TWILIO_FROM_WHATSAPP,
};

module.exports = { client, FROM };

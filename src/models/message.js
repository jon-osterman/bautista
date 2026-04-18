const db = require('../config/database');

async function log({ deal_id, direction, channel, from_number, to_number, body, message_type, twilio_sid = null }) {
  const { rows } = await db.query(
    `INSERT INTO messages
       (deal_id, direction, channel, from_number, to_number, body, message_type, twilio_sid)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [deal_id, direction, channel, from_number, to_number, body, message_type, twilio_sid]
  );
  return rows[0];
}

async function findByDeal(deal_id, limit = 50) {
  const { rows } = await db.query(
    'SELECT * FROM messages WHERE deal_id = $1 ORDER BY created_at DESC LIMIT $2',
    [deal_id, limit]
  );
  return rows;
}

async function findRecentInbound(deal_id, minutes = 60) {
  const { rows } = await db.query(
    `SELECT * FROM messages
     WHERE deal_id = $1 AND direction = 'inbound'
       AND created_at > NOW() - ($2 || ' minutes')::INTERVAL
     ORDER BY created_at DESC`,
    [deal_id, minutes]
  );
  return rows;
}

module.exports = { log, findByDeal, findRecentInbound };

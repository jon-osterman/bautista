const db = require('../config/database');

const STAGES = [
  'signed',
  'docs_requested',
  'docs_complete',
  'design_started',
  'design_approved',
  'permits_submitted',
  'permits_approved',
  'install_scheduled',
  'install_completed',
  'pto_submitted',
  'pto_granted',
];

async function findById(id) {
  const { rows } = await db.query('SELECT * FROM deals WHERE id = $1', [id]);
  return rows[0] || null;
}

async function findByCustomerPhone(phone) {
  const { rows } = await db.query(
    'SELECT * FROM deals WHERE customer_phone = $1 ORDER BY created_at DESC LIMIT 1',
    [phone]
  );
  return rows[0] || null;
}

async function create(data) {
  const {
    customer_name,
    customer_phone,
    current_stage = 'signed',
    account_manager_phone,
    sales_rep_phone = null,
    missing_documents = [],
    channel = 'sms',
  } = data;

  const { rows } = await db.query(
    `INSERT INTO deals
       (customer_name, customer_phone, current_stage, account_manager_phone,
        sales_rep_phone, missing_documents, channel)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [customer_name, customer_phone, current_stage, account_manager_phone,
     sales_rep_phone, missing_documents, channel]
  );
  return rows[0];
}

async function updateStage(id, newStage, changedBy = 'system') {
  const deal = await findById(id);
  if (!deal) throw new Error(`Deal ${id} not found`);

  const { rows } = await db.query(
    `UPDATE deals
     SET current_stage = $1, stage_updated_at = NOW(),
         escalation_level = 'none', escalation_updated_at = NULL,
         last_internal_nudge_at = NULL, updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [newStage, id]
  );

  await db.query(
    `INSERT INTO stage_history (deal_id, from_stage, to_stage, changed_by)
     VALUES ($1, $2, $3, $4)`,
    [id, deal.current_stage, newStage, changedBy]
  );

  return rows[0];
}

async function updateEscalation(id, level) {
  const { rows } = await db.query(
    `UPDATE deals
     SET escalation_level = $1, escalation_updated_at = NOW(), updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [level, id]
  );
  return rows[0];
}

async function touchCustomerUpdate(id) {
  await db.query(
    'UPDATE deals SET last_customer_update_at = NOW(), updated_at = NOW() WHERE id = $1',
    [id]
  );
}

async function touchInternalNudge(id) {
  await db.query(
    'UPDATE deals SET last_internal_nudge_at = NOW(), updated_at = NOW() WHERE id = $1',
    [id]
  );
}

async function setHumanOverride(id, value) {
  const { rows } = await db.query(
    'UPDATE deals SET human_override = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
    [value, id]
  );
  return rows[0];
}

async function findStalled() {
  const { rows } = await db.query(`
    SELECT * FROM deals
    WHERE human_override = FALSE
      AND current_stage != 'pto_granted'
      AND (
        (current_stage = 'docs_requested'     AND stage_updated_at < NOW() - INTERVAL '3 days')  OR
        (current_stage = 'design_started'     AND stage_updated_at < NOW() - INTERVAL '7 days')  OR
        (current_stage = 'permits_submitted'  AND stage_updated_at < NOW() - INTERVAL '14 days') OR
        (current_stage = 'install_scheduled'  AND stage_updated_at < NOW() - INTERVAL '7 days')  OR
        (current_stage = 'pto_submitted'      AND stage_updated_at < NOW() - INTERVAL '21 days')
      )
  `);
  return rows;
}

async function listAll() {
  const { rows } = await db.query('SELECT * FROM deals ORDER BY created_at DESC');
  return rows;
}

async function update(id, fields) {
  const allowed = ['missing_documents', 'account_manager_phone', 'sales_rep_phone', 'channel'];
  const sets = [];
  const values = [];
  let i = 1;

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      sets.push(`${key} = $${i++}`);
      values.push(fields[key]);
    }
  }

  if (sets.length === 0) return findById(id);

  sets.push(`updated_at = NOW()`);
  values.push(id);

  const { rows } = await db.query(
    `UPDATE deals SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0];
}

module.exports = {
  STAGES,
  findById,
  findByCustomerPhone,
  create,
  updateStage,
  updateEscalation,
  touchCustomerUpdate,
  touchInternalNudge,
  setHumanOverride,
  findStalled,
  listAll,
  update,
};

const anthropic = require('../config/anthropic');

const MODEL = 'claude-sonnet-4-6';

const STAGE_LABELS = {
  signed: 'Agreement Signed',
  docs_requested: 'Documents Requested',
  docs_complete: 'Documents Received',
  design_started: 'System Design In Progress',
  design_approved: 'Design Approved',
  permits_submitted: 'Permits Submitted',
  permits_approved: 'Permits Approved',
  install_scheduled: 'Installation Scheduled',
  install_completed: 'Installation Complete',
  pto_submitted: 'Permission to Operate Submitted',
  pto_granted: 'Permission to Operate Granted',
};

async function generateStageUpdateMessage(deal, newStage) {
  const label = STAGE_LABELS[newStage] || newStage;
  const prompt = `You are a customer success representative at a solar installation company.
Write a SHORT (2-3 sentences max) SMS update for a customer whose project just moved to the "${label}" stage.

Rules:
- Address the customer by first name: ${deal.customer_name.split(' ')[0]}
- Never promise specific timelines or dates
- Be positive and confident
- Keep it under 160 characters if possible
- Do not add any sign-off or company name

Customer name: ${deal.customer_name}
New stage: ${label}`;

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 200,
    messages: [{ role: 'user', content: prompt }],
  });

  return response.content[0].text.trim();
}

async function generateStalledCustomerMessage(deal) {
  const label = STAGE_LABELS[deal.current_stage] || deal.current_stage;
  const prompt = `You are a customer success representative at a solar installation company.
A customer's project has been in the "${label}" stage longer than expected. Write a SHORT (2-3 sentences) reassuring SMS.

Rules:
- Address the customer by first name: ${deal.customer_name.split(' ')[0]}
- Do NOT promise timelines or dates
- Say the team is actively checking on it
- Be warm and confident, not apologetic
- Keep it under 160 characters if possible

Customer name: ${deal.customer_name}
Current stage: ${label}`;

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 200,
    messages: [{ role: 'user', content: prompt }],
  });

  return response.content[0].text.trim();
}

async function generateStalledAMMessage(deal) {
  const label = STAGE_LABELS[deal.current_stage] || deal.current_stage;
  const daysSince = Math.floor((Date.now() - new Date(deal.stage_updated_at)) / 86400000);
  const prompt = `You are an internal operations system at a solar company.
Write a SHORT internal nudge message to an account manager about a stalled deal.

Rules:
- Be direct and factual, no fluff
- State the customer name, current stage, and how many days it has been stalled
- Ask them to take action or update the status
- Keep it under 160 characters

Customer: ${deal.customer_name}
Stage: ${label}
Days stalled: ${daysSince}
Escalation level: ${deal.escalation_level}`;

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 150,
    messages: [{ role: 'user', content: prompt }],
  });

  return response.content[0].text.trim();
}

async function classifyInboundMessage(body) {
  const prompt = `Classify this inbound customer message into exactly ONE of these categories:
- update_request
- docs
- complaint
- scheduling
- legal
- cancellation
- payment
- other

Message: "${body}"

Reply with only the category name, nothing else.`;

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 20,
    messages: [{ role: 'user', content: prompt }],
  });

  const raw = response.content[0].text.trim().toLowerCase();
  const valid = ['update_request', 'docs', 'complaint', 'scheduling', 'legal', 'cancellation', 'payment', 'other'];
  return valid.includes(raw) ? raw : 'other';
}

async function generateInboundReply(deal, classification) {
  const label = STAGE_LABELS[deal.current_stage] || deal.current_stage;
  const missingDocs = deal.missing_documents?.length
    ? `Missing documents: ${deal.missing_documents.join(', ')}.`
    : '';

  const escalateCategories = ['legal', 'cancellation', 'payment'];
  if (escalateCategories.includes(classification)) {
    return `Hi ${deal.customer_name.split(' ')[0]}, your message has been flagged and a team member will reach out shortly to assist you directly.`;
  }

  const prompt = `You are a customer success representative at a solar installation company.
A customer sent a message classified as: ${classification}
Write a SHORT (2-3 sentences) auto-reply that gives them their current project status.

Rules:
- Address by first name: ${deal.customer_name.split(' ')[0]}
- Never promise timelines or dates
- Be clear, warm, and confident
- Keep it under 160 characters if possible

Current stage: ${label}
${missingDocs}`;

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 200,
    messages: [{ role: 'user', content: prompt }],
  });

  return response.content[0].text.trim();
}

module.exports = {
  generateStageUpdateMessage,
  generateStalledCustomerMessage,
  generateStalledAMMessage,
  classifyInboundMessage,
  generateInboundReply,
  STAGE_LABELS,
};

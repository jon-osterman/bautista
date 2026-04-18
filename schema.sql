CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE deal_stage AS ENUM (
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
  'pto_granted'
);

CREATE TYPE escalation_level AS ENUM ('none', 'L1', 'L2', 'L3');

CREATE TABLE IF NOT EXISTS deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  current_stage deal_stage NOT NULL DEFAULT 'signed',
  stage_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  account_manager_phone VARCHAR(20) NOT NULL,
  sales_rep_phone VARCHAR(20),
  missing_documents TEXT[] DEFAULT '{}',
  last_customer_update_at TIMESTAMPTZ,
  last_internal_nudge_at TIMESTAMPTZ,
  escalation_level escalation_level NOT NULL DEFAULT 'none',
  escalation_updated_at TIMESTAMPTZ,
  human_override BOOLEAN NOT NULL DEFAULT FALSE,
  channel VARCHAR(10) NOT NULL DEFAULT 'sms',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  channel VARCHAR(10) NOT NULL CHECK (channel IN ('sms', 'whatsapp')),
  from_number VARCHAR(30) NOT NULL,
  to_number VARCHAR(30) NOT NULL,
  body TEXT NOT NULL,
  message_type VARCHAR(50),
  twilio_sid VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  from_stage deal_stage,
  to_stage deal_stage NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  changed_by VARCHAR(100) DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_deals_customer_phone ON deals(customer_phone);
CREATE INDEX IF NOT EXISTS idx_deals_current_stage ON deals(current_stage);
CREATE INDEX IF NOT EXISTS idx_deals_escalation ON deals(escalation_level);
CREATE INDEX IF NOT EXISTS idx_messages_deal_id ON messages(deal_id);
CREATE INDEX IF NOT EXISTS idx_messages_direction ON messages(direction);
CREATE INDEX IF NOT EXISTS idx_stage_history_deal_id ON stage_history(deal_id);

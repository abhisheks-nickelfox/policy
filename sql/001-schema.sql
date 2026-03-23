-- NFX Policies — Full Schema Migration
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard → SQL Editor)

-- ─────────────────────────────────────────────────────────────────
-- organizations
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS organizations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  domain        TEXT NOT NULL UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO organizations (id, name, domain)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Nickelfox',
  'nickelfox.com'
)
ON CONFLICT (domain) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────
-- users
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id),
  azure_object_id   TEXT NOT NULL UNIQUE,
  email             TEXT NOT NULL,
  display_name      TEXT,
  role              TEXT NOT NULL DEFAULT 'employee'
                    CHECK (role IN ('employee', 'manager', 'admin')),
  onboarded_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_org        ON users(organization_id);
CREATE INDEX IF NOT EXISTS idx_users_azure_oid  ON users(azure_object_id);
CREATE INDEX IF NOT EXISTS idx_users_email      ON users(email);

-- ─────────────────────────────────────────────────────────────────
-- policy_documents
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS policy_documents (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES organizations(id),
  sharepoint_item_id    TEXT NOT NULL,
  name                  TEXT NOT NULL,
  description           TEXT,
  file_type             TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx', 'pptx', 'other')),
  version               TEXT,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, sharepoint_item_id)
);

CREATE INDEX IF NOT EXISTS idx_policy_docs_org ON policy_documents(organization_id);

-- ─────────────────────────────────────────────────────────────────
-- read_events
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS read_events (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id),
  user_id             UUID NOT NULL REFERENCES users(id),
  document_id         UUID NOT NULL REFERENCES policy_documents(id),
  started_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  duration_seconds    INTEGER DEFAULT 0,
  scroll_depth        SMALLINT DEFAULT 0,
  pages_viewed        INTEGER DEFAULT 0,
  total_pages         INTEGER,
  last_page           INTEGER DEFAULT 0,
  progress_percentage SMALLINT DEFAULT 0,
  completed_at        TIMESTAMPTZ,
  ip_address          TEXT,
  user_agent          TEXT
);

CREATE INDEX IF NOT EXISTS idx_read_events_user ON read_events(user_id);
CREATE INDEX IF NOT EXISTS idx_read_events_doc  ON read_events(document_id);
CREATE INDEX IF NOT EXISTS idx_read_events_org  ON read_events(organization_id);

-- ─────────────────────────────────────────────────────────────────
-- acknowledgements
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS acknowledgements (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  user_id          UUID NOT NULL REFERENCES users(id),
  document_id      UUID NOT NULL REFERENCES policy_documents(id),
  read_event_id    UUID REFERENCES read_events(id),
  document_version TEXT,
  acknowledged_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, document_id, document_version)
);

CREATE INDEX IF NOT EXISTS idx_acks_user ON acknowledgements(user_id);
CREATE INDEX IF NOT EXISTS idx_acks_doc  ON acknowledgements(document_id);
CREATE INDEX IF NOT EXISTS idx_acks_org  ON acknowledgements(organization_id);

-- ─────────────────────────────────────────────────────────────────
-- policy_deadlines
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS policy_deadlines (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  document_id      UUID NOT NULL REFERENCES policy_documents(id),
  deadline_at      TIMESTAMPTZ NOT NULL,
  created_by       UUID NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, document_id)
);

-- ─────────────────────────────────────────────────────────────────
-- reminders
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reminders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  user_id          UUID NOT NULL REFERENCES users(id),
  document_id      UUID NOT NULL REFERENCES policy_documents(id),
  reminder_type    TEXT NOT NULL CHECK (reminder_type IN ('email', 'escalation')),
  sent_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  escalated_to     UUID REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_doc  ON reminders(document_id);

-- ─────────────────────────────────────────────────────────────────
-- completion_rules
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS completion_rules (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) UNIQUE,
  min_time_seconds INTEGER NOT NULL DEFAULT 30,
  min_scroll_depth SMALLINT NOT NULL DEFAULT 70,
  min_pages_ratio  SMALLINT NOT NULL DEFAULT 80,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO completion_rules (organization_id)
VALUES ('00000000-0000-0000-0000-000000000001')
ON CONFLICT (organization_id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────
-- user_policy_status VIEW
-- ─────────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW user_policy_status AS
SELECT
  u.id                AS user_id,
  u.email,
  u.display_name,
  u.organization_id,
  pd.id               AS document_id,
  pd.name             AS document_name,
  pd.version          AS current_version,
  COALESCE(re.progress_percentage, 0) AS progress_percentage,
  CASE
    WHEN a.id IS NOT NULL                    THEN 'completed'
    WHEN re.id IS NOT NULL AND re.progress_percentage > 0 THEN 'in_progress'
    ELSE 'not_started'
  END                 AS completion_status,
  re.duration_seconds,
  re.scroll_depth,
  re.pages_viewed,
  re.total_pages,
  a.acknowledged_at,
  dl.deadline_at
FROM users u
CROSS JOIN policy_documents pd
LEFT JOIN LATERAL (
  SELECT * FROM read_events r
  WHERE r.user_id = u.id AND r.document_id = pd.id
  ORDER BY r.started_at DESC LIMIT 1
) re ON true
LEFT JOIN acknowledgements a
  ON a.user_id = u.id
  AND a.document_id = pd.id
  AND a.document_version = pd.version
LEFT JOIN policy_deadlines dl
  ON dl.document_id = pd.id
  AND dl.organization_id = u.organization_id
WHERE pd.is_active = true;

-- ─────────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────────
ALTER TABLE organizations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE policy_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE read_events      ENABLE ROW LEVEL SECURITY;
ALTER TABLE acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE policy_deadlines ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders        ENABLE ROW LEVEL SECURITY;
ALTER TABLE completion_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_profile"
ON users FOR SELECT
USING (id = auth.uid()::uuid);

CREATE POLICY "users_read_active_policies"
ON policy_documents FOR SELECT
USING (is_active = true);

CREATE POLICY "users_read_own_events"
ON read_events FOR SELECT
USING (user_id = auth.uid()::uuid);

CREATE POLICY "users_insert_own_events"
ON read_events FOR INSERT
WITH CHECK (user_id = auth.uid()::uuid);

CREATE POLICY "users_update_own_events"
ON read_events FOR UPDATE
USING (user_id = auth.uid()::uuid);

CREATE POLICY "users_read_own_acks"
ON acknowledgements FOR SELECT
USING (user_id = auth.uid()::uuid);

CREATE POLICY "users_insert_own_acks"
ON acknowledgements FOR INSERT
WITH CHECK (user_id = auth.uid()::uuid);

CREATE POLICY "users_read_deadlines"
ON policy_deadlines FOR SELECT
USING (true);

CREATE POLICY "users_read_completion_rules"
ON completion_rules FOR SELECT
USING (true);

CREATE POLICY "users_read_own_reminders"
ON reminders FOR SELECT
USING (user_id = auth.uid()::uuid);

-- NFX Policies — Onboarding & Notification Enhancements
-- Run this after 001-schema.sql and 002-seed-test-data.sql

-- ─────────────────────────────────────────────────────────────────
-- notifications table — logs all emails sent (reminders, new policy alerts, onboarding)
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  user_id          UUID NOT NULL REFERENCES users(id),
  document_id      UUID REFERENCES policy_documents(id),
  type             TEXT NOT NULL CHECK (type IN ('reminder', 'new_policy', 'onboarding', 'escalation')),
  channel          TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'in_app')),
  subject          TEXT,
  sent_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_doc  ON notifications(document_id);
CREATE INDEX IF NOT EXISTS idx_notifications_org  ON notifications(organization_id);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_notifications"
ON notifications FOR SELECT
USING (user_id = auth.uid()::uuid);

-- ─────────────────────────────────────────────────────────────────
-- Add onboarding fields to users if not present
-- ─────────────────────────────────────────────────────────────────
-- The onboarded_at column already exists from 001-schema.sql.
-- We'll use it to track new employees (those onboarded within last N days).

-- ─────────────────────────────────────────────────────────────────
-- View: new_employee_status — shows onboarding progress for recent joiners
-- ─────────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW new_employee_status AS
SELECT
  u.id               AS user_id,
  u.email,
  u.display_name,
  u.role,
  u.organization_id,
  u.onboarded_at,
  u.created_at,
  COUNT(pd.id)       AS total_policies,
  COUNT(a.id)        AS acknowledged_count,
  CASE
    WHEN COUNT(pd.id) = 0 THEN 100
    ELSE ROUND((COUNT(a.id)::numeric / COUNT(pd.id)::numeric) * 100)
  END                AS onboarding_progress
FROM users u
CROSS JOIN policy_documents pd
LEFT JOIN acknowledgements a
  ON a.user_id = u.id
  AND a.document_id = pd.id
  AND a.document_version = pd.version
WHERE pd.is_active = true
  AND u.onboarded_at >= now() - interval '14 days'
GROUP BY u.id, u.email, u.display_name, u.role, u.organization_id, u.onboarded_at, u.created_at;

-- ─────────────────────────────────────────────────────────────────
-- Seed demo notifications
-- ─────────────────────────────────────────────────────────────────
INSERT INTO notifications (organization_id, user_id, document_id, type, subject, sent_at)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000003', 'bbbbbbbb-0001-0001-0001-000000000002', 'reminder', 'Reminder: Please read Data Privacy Policy', now() - interval '1 day'),
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000004', 'bbbbbbbb-0001-0001-0001-000000000001', 'reminder', 'Reminder: Please read Employee Code of Conduct', now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000004', 'bbbbbbbb-0001-0001-0001-000000000001', 'escalation', 'Escalation: Jane Doe has not completed Code of Conduct', now() - interval '1 day'),
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000005', NULL, 'onboarding', 'Welcome to NFX! You have 5 policies to review', now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000003', NULL, 'new_policy', 'New policy added: Anti-Harassment Policy', now() - interval '1 day')
ON CONFLICT DO NOTHING;

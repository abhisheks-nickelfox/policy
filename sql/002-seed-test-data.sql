-- NFX Policies — Test Seed Data
-- Run this after 001-schema.sql to populate test data for demo mode.

-- ─────────────────────────────────────────────────────────────────
-- Test users (matching Azure AD mock users)
-- ─────────────────────────────────────────────────────────────────
INSERT INTO users (id, organization_id, azure_object_id, email, display_name, role, onboarded_at)
VALUES
  ('aaaaaaaa-0001-0001-0001-000000000001', '00000000-0000-0000-0000-000000000001', 'test-admin-oid', 'admin@nickelfoxnet.onmicrosoft.com', 'Admin User', 'admin', now()),
  ('aaaaaaaa-0001-0001-0001-000000000002', '00000000-0000-0000-0000-000000000001', 'test-manager-oid', 'manager@nickelfoxnet.onmicrosoft.com', 'Manager User', 'manager', now()),
  ('aaaaaaaa-0001-0001-0001-000000000003', '00000000-0000-0000-0000-000000000001', 'test-employee-oid', 'employee@nickelfoxnet.onmicrosoft.com', 'Employee User', 'employee', now()),
  ('aaaaaaaa-0001-0001-0001-000000000004', '00000000-0000-0000-0000-000000000001', 'test-employee2-oid', 'employee2@nickelfoxnet.onmicrosoft.com', 'Jane Doe', 'employee', now()),
  ('aaaaaaaa-0001-0001-0001-000000000005', '00000000-0000-0000-0000-000000000001', 'test-employee3-oid', 'employee3@nickelfoxnet.onmicrosoft.com', 'John Smith', 'employee', now())
ON CONFLICT (azure_object_id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────
-- Test policy documents (matching mock Graph items)
-- ─────────────────────────────────────────────────────────────────
INSERT INTO policy_documents (id, organization_id, sharepoint_item_id, name, file_type, version, is_active)
VALUES
  ('bbbbbbbb-0001-0001-0001-000000000001', '00000000-0000-0000-0000-000000000001', 'mock-pdf-001', 'Employee Code of Conduct.pdf', 'pdf', '"v1-code-of-conduct"', true),
  ('bbbbbbbb-0001-0001-0001-000000000002', '00000000-0000-0000-0000-000000000001', 'mock-pdf-002', 'Data Privacy Policy.pdf', 'pdf', '"v1-data-privacy"', true),
  ('bbbbbbbb-0001-0001-0001-000000000003', '00000000-0000-0000-0000-000000000001', 'mock-pdf-003', 'Workplace Safety Guidelines.pdf', 'pdf', '"v1-safety-guidelines"', true),
  ('bbbbbbbb-0001-0001-0001-000000000004', '00000000-0000-0000-0000-000000000001', 'mock-docx-001', 'Remote Work Policy.docx', 'docx', '"v1-remote-work"', true),
  ('bbbbbbbb-0001-0001-0001-000000000005', '00000000-0000-0000-0000-000000000001', 'mock-pdf-004', 'Anti-Harassment Policy.pdf', 'pdf', '"v1-anti-harassment"', true)
ON CONFLICT (organization_id, sharepoint_item_id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────
-- Test deadlines (some upcoming, some past)
-- ─────────────────────────────────────────────────────────────────
INSERT INTO policy_deadlines (organization_id, document_id, deadline_at, created_by)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'bbbbbbbb-0001-0001-0001-000000000001', now() + interval '7 days', 'aaaaaaaa-0001-0001-0001-000000000001'),
  ('00000000-0000-0000-0000-000000000001', 'bbbbbbbb-0001-0001-0001-000000000002', now() - interval '2 days', 'aaaaaaaa-0001-0001-0001-000000000001'),
  ('00000000-0000-0000-0000-000000000001', 'bbbbbbbb-0001-0001-0001-000000000005', now() + interval '14 days', 'aaaaaaaa-0001-0001-0001-000000000001')
ON CONFLICT (organization_id, document_id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────
-- Test read events (simulate different reading states)
-- ─────────────────────────────────────────────────────────────────

-- Employee fully read Code of Conduct
INSERT INTO read_events (id, organization_id, user_id, document_id, duration_seconds, scroll_depth, pages_viewed, total_pages, last_page, progress_percentage, completed_at)
VALUES (
  'cccccccc-0001-0001-0001-000000000001',
  '00000000-0000-0000-0000-000000000001',
  'aaaaaaaa-0001-0001-0001-000000000003',
  'bbbbbbbb-0001-0001-0001-000000000001',
  120, 100, 5, 5, 5, 100, now()
);

-- Employee partially read Data Privacy Policy
INSERT INTO read_events (id, organization_id, user_id, document_id, duration_seconds, scroll_depth, pages_viewed, total_pages, last_page, progress_percentage)
VALUES (
  'cccccccc-0001-0001-0001-000000000002',
  '00000000-0000-0000-0000-000000000001',
  'aaaaaaaa-0001-0001-0001-000000000003',
  'bbbbbbbb-0001-0001-0001-000000000002',
  15, 40, 2, 5, 2, 35
);

-- Jane Doe partially read Code of Conduct
INSERT INTO read_events (id, organization_id, user_id, document_id, duration_seconds, scroll_depth, pages_viewed, total_pages, last_page, progress_percentage)
VALUES (
  'cccccccc-0001-0001-0001-000000000003',
  '00000000-0000-0000-0000-000000000001',
  'aaaaaaaa-0001-0001-0001-000000000004',
  'bbbbbbbb-0001-0001-0001-000000000001',
  25, 60, 3, 5, 3, 55
);

-- ─────────────────────────────────────────────────────────────────
-- Test acknowledgements
-- ─────────────────────────────────────────────────────────────────
INSERT INTO acknowledgements (organization_id, user_id, document_id, read_event_id, document_version)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'aaaaaaaa-0001-0001-0001-000000000003',
  'bbbbbbbb-0001-0001-0001-000000000001',
  'cccccccc-0001-0001-0001-000000000001',
  '"v1-code-of-conduct"'
)
ON CONFLICT (user_id, document_id, document_version) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────
-- Test reminders
-- ─────────────────────────────────────────────────────────────────
INSERT INTO reminders (organization_id, user_id, document_id, reminder_type)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000004', 'bbbbbbbb-0001-0001-0001-000000000002', 'email'),
  ('00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0001-0001-0001-000000000005', 'bbbbbbbb-0001-0001-0001-000000000002', 'escalation');

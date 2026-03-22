# Task 04 — Database (Supabase Schema & RLS)

## Goal

Create the Supabase Postgres schema, enable Row-Level Security, and set up the Supabase client helpers for both browser and server usage.

---

## Files to Create / Modify

- `services/supabase/client.ts` — browser singleton
- `services/supabase/server.ts` — server client (cookie-based) + admin client
- SQL migration (run in Supabase SQL editor)

---

## Step-by-Step Tasks

### 1. Run the following SQL in the Supabase SQL editor

```sql
-- ─────────────────────────────────────────────────────────────────
-- organizations
-- One row is seeded for Phase 1. Phase 2 will add more rows.
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS organizations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  domain        TEXT NOT NULL UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed the default org (replace values as needed)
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
-- Source of truth is SharePoint; this table caches metadata.
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS policy_documents (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES organizations(id),
  sharepoint_item_id    TEXT NOT NULL,
  name                  TEXT NOT NULL,
  description           TEXT,
  file_type             TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx', 'pptx', 'other')),
  version               TEXT,           -- Graph API eTag; change triggers re-acknowledgement
  is_active             BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, sharepoint_item_id)
);

CREATE INDEX IF NOT EXISTS idx_policy_docs_org ON policy_documents(organization_id);

-- ─────────────────────────────────────────────────────────────────
-- read_events
-- Mutable progress log — updated as the user scrolls/reads.
-- Rows are created when the viewer opens and updated via PATCH
-- as the client reports progress (scroll, pages, time).
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS read_events (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id),
  user_id             UUID NOT NULL REFERENCES users(id),
  document_id         UUID NOT NULL REFERENCES policy_documents(id),
  started_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  duration_seconds    INTEGER DEFAULT 0,        -- cumulative seconds spent in viewer
  scroll_depth        SMALLINT DEFAULT 0,        -- 0-100 max scroll percentage reached
  pages_viewed        INTEGER DEFAULT 0,         -- distinct pages the user rendered
  total_pages         INTEGER,                   -- document total page count (set on first load)
  last_page           INTEGER DEFAULT 0,         -- last page viewed (for resume support)
  progress_percentage SMALLINT DEFAULT 0,        -- computed engagement score 0-100
  completed_at        TIMESTAMPTZ,               -- set when progress_percentage reaches 100
  ip_address          TEXT,
  user_agent          TEXT
);

CREATE INDEX IF NOT EXISTS idx_read_events_user ON read_events(user_id);
CREATE INDEX IF NOT EXISTS idx_read_events_doc  ON read_events(document_id);
CREATE INDEX IF NOT EXISTS idx_read_events_org  ON read_events(organization_id);

-- ─────────────────────────────────────────────────────────────────
-- acknowledgements
-- One row per (user, document, document_version).
-- When a document is updated (eTag changes), a new row is required.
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
-- HR sets a deadline per document. Used by reminder cron and
-- escalation logic. One row per (document, organization).
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS policy_deadlines (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  document_id      UUID NOT NULL REFERENCES policy_documents(id),
  deadline_at      TIMESTAMPTZ NOT NULL,
  created_by       UUID NOT NULL REFERENCES users(id),       -- HR/admin who set it
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, document_id)
);

-- ─────────────────────────────────────────────────────────────────
-- reminders
-- Immutable log of every reminder sent. Prevents duplicate sends.
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reminders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  user_id          UUID NOT NULL REFERENCES users(id),
  document_id      UUID NOT NULL REFERENCES policy_documents(id),
  reminder_type    TEXT NOT NULL CHECK (reminder_type IN ('email', 'escalation')),
  sent_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  escalated_to     UUID REFERENCES users(id)  -- manager/HR who received escalation
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_doc  ON reminders(document_id);

-- ─────────────────────────────────────────────────────────────────
-- completion_status VIEW
-- Computed view that HR uses for compliance dashboards.
-- Derives status from read_events + acknowledgements per user/doc.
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
-- Completion rules configuration
-- Server-side thresholds — stored in DB so HR can adjust without
-- a code deploy. One row per organization.
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS completion_rules (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) UNIQUE,
  min_time_seconds INTEGER NOT NULL DEFAULT 30,       -- minimum seconds in viewer
  min_scroll_depth SMALLINT NOT NULL DEFAULT 70,       -- minimum scroll percentage
  min_pages_ratio  SMALLINT NOT NULL DEFAULT 80,       -- minimum % of pages viewed
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed default rules for the default org
INSERT INTO completion_rules (organization_id)
VALUES ('00000000-0000-0000-0000-000000000001')
ON CONFLICT (organization_id) DO NOTHING;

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

-- All authenticated users can read active policy documents in their org
-- (we rely on server-side session checks; anon users have no access)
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

CREATE POLICY "users_read_own_acks"
ON acknowledgements FOR SELECT
USING (user_id = auth.uid()::uuid);

CREATE POLICY "users_insert_own_acks"
ON acknowledgements FOR INSERT
WITH CHECK (user_id = auth.uid()::uuid);

-- read_events: users can UPDATE their own events (progress reporting)
CREATE POLICY "users_update_own_events"
ON read_events FOR UPDATE
USING (user_id = auth.uid()::uuid);

-- policy_deadlines: read-only for all authenticated users
CREATE POLICY "users_read_deadlines"
ON policy_deadlines FOR SELECT
USING (true);

-- completion_rules: read-only for all authenticated users
CREATE POLICY "users_read_completion_rules"
ON completion_rules FOR SELECT
USING (true);

-- reminders: users can read their own reminders
CREATE POLICY "users_read_own_reminders"
ON reminders FOR SELECT
USING (user_id = auth.uid()::uuid);
```

> **Note**: API routes use `SUPABASE_SERVICE_ROLE_KEY` (admin client) which bypasses RLS entirely. RLS policies above are for direct client access. Prefer the service role key in all API routes.

---

### 2. Browser Supabase client — `services/supabase/client.ts`

```typescript
import { createBrowserClient } from '@supabase/ssr';
import { env } from '@/lib/env';

export function createSupabaseBrowserClient() {
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
```

### 3. Server Supabase clients — `services/supabase/server.ts`

Two clients:
- **Cookie-based client**: for user-scoped reads (respects RLS)
- **Admin client**: uses `SERVICE_ROLE_KEY`, bypasses RLS — used in API routes

```typescript
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

// Cookie-based client for RSC and server actions (respects RLS)
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        },
      },
    }
  );
}

// Admin client for API routes — bypasses RLS
export function createSupabaseServerAdmin() {
  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
}
```

---

## Environment Variables Required

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Server-only. Never expose to browser.
DEFAULT_ORG_ID=00000000-0000-0000-0000-000000000001
```

---

## Acceptance Criteria

- [ ] All eight tables (`organizations`, `users`, `policy_documents`, `read_events`, `acknowledgements`, `policy_deadlines`, `reminders`, `completion_rules`) exist with correct columns and constraints
- [ ] `read_events` has progress tracking columns: `scroll_depth`, `pages_viewed`, `total_pages`, `last_page`, `progress_percentage`, `completed_at`
- [ ] `user_policy_status` view returns `completion_status` as `not_started`, `in_progress`, or `completed` for every user×document pair
- [ ] `completion_rules` seed row exists for the default org with `min_time_seconds=30`, `min_scroll_depth=70`, `min_pages_ratio=80`
- [ ] RLS is enabled on all tables including new ones
- [ ] The seed org row exists (`domain = 'nickelfox.com'`)
- [ ] `createSupabaseServerAdmin()` can insert a test row into `users` without error
- [ ] `createSupabaseBrowserClient()` can query `policy_documents` (anon read is allowed via RLS)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is never referenced in any `'use client'` file

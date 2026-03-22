# Task 06 — API Route Handlers

## Goal

Implement all Next.js API route handlers. These are the only server-side entry points that interact with SharePoint, Supabase, and the file proxy. All routes require authentication.

---

## Files to Create

- `app/api/policies/route.ts`
- `app/api/policies/[id]/route.ts`
- `app/api/policies/[id]/html/route.ts`
- `app/api/read-events/route.ts`
- `app/api/read-events/[id]/route.ts` — **NEW** progress updates
- `app/api/acknowledgements/route.ts`
- `app/api/me/acknowledgements/route.ts`
- `app/api/admin/compliance/route.ts` — **NEW** HR dashboard data
- `app/api/admin/compliance/export/route.ts` — **NEW** CSV export
- `app/api/admin/deadlines/route.ts` — **NEW** deadline management
- `app/api/cron/send-reminders/route.ts` — **NEW** daily reminder cron
- `app/api/cron/sync-sharepoint/route.ts` — **NEW** SharePoint sync cron
- `lib/apiAuth.ts` — shared auth guard
- `lib/requireRole.ts` — **NEW** role-based guard for admin/HR routes

---

## Shared Auth Guard Helper

Create a small helper to reduce boilerplate in every route:

```typescript
// lib/apiAuth.ts
import { auth } from '@/lib/auth';
import { createSupabaseServerAdmin } from '@/services/supabase/server';

export async function requireAuth() {
  const session = await auth();
  if (!session?.accessToken) {
    return { session: null, supabase: null, error: new Response('Unauthorized', { status: 401 }) };
  }
  const supabase = createSupabaseServerAdmin();
  return { session, supabase, error: null };
}
```

---

## Route 1: List policies — `app/api/policies/route.ts`

**GET /api/policies**

Logic:
1. Authenticate
2. List files from SharePoint via `listPoliciesFromSharePoint()`
3. Upsert any new files into Supabase `policy_documents`
4. Fetch the current user's `acknowledgements`
5. Merge and return `PolicyFile[]`

```typescript
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiAuth';
import { listPoliciesFromSharePoint } from '@/services/graph/filesService';
import { fileTypeFromMime, fileTypeFromName } from '@/utils/fileUtils';
import { env } from '@/lib/env';

export async function GET() {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  // 1. Fetch files from SharePoint
  const graphItems = await listPoliciesFromSharePoint();

  // 2. Upsert new/changed files into policy_documents
  if (graphItems.length > 0) {
    const upsertRows = graphItems.map((item) => ({
      organization_id: env.DEFAULT_ORG_ID,
      sharepoint_item_id: item.id,
      name: item.name,
      file_type: item.file?.mimeType
        ? fileTypeFromMime(item.file.mimeType)
        : fileTypeFromName(item.name),
      version: item.eTag,
      is_active: true,
    }));

    await supabase!
      .from('policy_documents')
      .upsert(upsertRows, { onConflict: 'organization_id,sharepoint_item_id' });
  }

  // 3. Fetch Supabase records (now upserted)
  const { data: docs } = await supabase!
    .from('policy_documents')
    .select('id, sharepoint_item_id, name, file_type, version, is_active')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .eq('is_active', true);

  if (!docs) return NextResponse.json([]);

  // 4. Fetch user's acknowledgements
  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  const { data: acks } = userRow
    ? await supabase!
        .from('acknowledgements')
        .select('document_id, document_version, acknowledged_at')
        .eq('user_id', userRow.id)
    : { data: [] };

  const ackMap = new Map(
    (acks ?? []).map((a) => [`${a.document_id}_${a.document_version}`, a])
  );

  // 5. Merge and return
  const result = docs.map((doc) => {
    const ack = ackMap.get(`${doc.id}_${doc.version}`);
    return {
      id: doc.id,
      sharepointItemId: doc.sharepoint_item_id,
      name: doc.name,
      fileType: doc.file_type,
      version: doc.version,
      acknowledged: !!ack,
      acknowledgedAt: ack?.acknowledged_at ?? null,
    };
  });

  return NextResponse.json(result);
}
```

---

## Route 2: File proxy (PDF) — `app/api/policies/[id]/route.ts`

**GET /api/policies/[id]**

Proxies the file from SharePoint to the browser with `Content-Disposition: inline`. Never exposes the Graph download URL. Prevents browser download.

```typescript
import { requireAuth } from '@/lib/apiAuth';
import { getFileDownloadUrl, getFileMimeType } from '@/services/graph/filesService';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { env } from '@/lib/env';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { session, error } = await requireAuth();
  if (error) return error;

  // Look up the SharePoint item ID from Supabase
  const supabase = createSupabaseServerAdmin();
  const { data: doc } = await supabase
    .from('policy_documents')
    .select('sharepoint_item_id, file_type')
    .eq('id', id)
    .single();

  if (!doc) return new Response('Not found', { status: 404 });

  const [downloadUrl, mimeType] = await Promise.all([
    getFileDownloadUrl(doc.sharepoint_item_id),
    getFileMimeType(doc.sharepoint_item_id),
  ]);

  // Proxy stream — download URL never reaches the browser
  const upstream = await fetch(downloadUrl);

  if (!upstream.ok) {
    return new Response('Failed to fetch file from SharePoint', { status: 502 });
  }

  return new Response(upstream.body, {
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': 'inline',             // render in browser, not download
      'Cache-Control': 'no-store, no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
```

---

## Route 3: DOCX → HTML — `app/api/policies/[id]/html/route.ts`

**GET /api/policies/[id]/html**

Converts a Word document to sanitized HTML server-side. Must run on Node.js runtime (not Edge).

```typescript
// mammoth is not Edge-compatible
export const runtime = 'nodejs';

import mammoth from 'mammoth';
import DOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiAuth';
import { getFileDownloadUrl } from '@/services/graph/filesService';
import { createSupabaseServerAdmin } from '@/services/supabase/server';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await requireAuth();
  if (error) return error;

  const supabase = createSupabaseServerAdmin();
  const { data: doc } = await supabase
    .from('policy_documents')
    .select('sharepoint_item_id, file_type')
    .eq('id', id)
    .single();

  if (!doc) return new Response('Not found', { status: 404 });
  if (doc.file_type !== 'docx') {
    return NextResponse.json({ error: 'Not a DOCX file' }, { status: 400 });
  }

  const downloadUrl = await getFileDownloadUrl(doc.sharepoint_item_id);
  const fileRes = await fetch(downloadUrl);
  const buffer = Buffer.from(await fileRes.arrayBuffer());

  const { value: rawHtml } = await mammoth.convertToHtml({ buffer });

  // Sanitize with DOMPurify (server-side via jsdom)
  const { window } = new JSDOM('');
  const purify = DOMPurify(window as unknown as Window);
  const html = purify.sanitize(rawHtml);

  return NextResponse.json({ html });
}
```

> **Note**: Install `jsdom` for server-side DOMPurify: `npm install jsdom @types/jsdom`

---

## Role-Based Auth Guard — `lib/requireRole.ts`

Admin/HR routes need role checks in addition to authentication.

```typescript
import { requireAuth } from '@/lib/apiAuth';

type AllowedRole = 'admin' | 'manager';

export async function requireRole(...roles: AllowedRole[]) {
  const authResult = await requireAuth();
  if (authResult.error) return authResult;

  const { supabase, session } = authResult;

  const { data: userRow } = await supabase!
    .from('users')
    .select('id, role')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow || !roles.includes(userRow.role as AllowedRole)) {
    return {
      ...authResult,
      error: new Response('Forbidden', { status: 403 }),
    };
  }

  return { ...authResult, userRow };
}
```

---

## Route 4: Log read event — `app/api/read-events/route.ts`

**POST /api/read-events**

Called when a user opens a document viewer. Also returns the org's `completionRules` so the client knows the thresholds to display progress against.

```typescript
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/apiAuth';
import { env } from '@/lib/env';

const schema = z.object({
  documentId: z.string().uuid(),
  totalPages: z.number().int().positive().optional(), // set by client after PDF loads
});

export async function POST(req: Request) {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Look up internal user ID
  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('User not found', { status: 404 });

  // Fetch completion rules for the org
  const { data: rules } = await supabase!
    .from('completion_rules')
    .select('min_time_seconds, min_scroll_depth, min_pages_ratio')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .single();

  const { data, error: dbError } = await supabase!
    .from('read_events')
    .insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: userRow.id,
      document_id: parsed.data.documentId,
      total_pages: parsed.data.totalPages ?? null,
      started_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({
    readEventId: data.id,
    completionRules: rules ?? {
      min_time_seconds: 30,
      min_scroll_depth: 70,
      min_pages_ratio: 80,
    },
  }, { status: 201 });
}
```

---

## Route 5: Update reading progress — `app/api/read-events/[id]/route.ts`

**PATCH /api/read-events/[id]**

Called periodically by the client (every 5 seconds) as the user reads. Updates scroll depth, pages viewed, duration, and computes `progress_percentage`. This is the core of the real reading tracking system.

```typescript
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/apiAuth';
import { env } from '@/lib/env';

const schema = z.object({
  durationSeconds: z.number().int().min(0),
  scrollDepth: z.number().int().min(0).max(100),
  pagesViewed: z.number().int().min(0),
  totalPages: z.number().int().positive().optional(),
  lastPage: z.number().int().min(0).optional(),
});

function computeProgress(
  durationSeconds: number,
  scrollDepth: number,
  pagesViewed: number,
  totalPages: number | null,
  rules: { min_time_seconds: number; min_scroll_depth: number; min_pages_ratio: number }
): number {
  // Weight: 40% time, 30% scroll, 30% pages
  const timeScore = Math.min(durationSeconds / rules.min_time_seconds, 1) * 40;
  const scrollScore = Math.min(scrollDepth / rules.min_scroll_depth, 1) * 30;

  let pageScore = 30; // default full if no page info
  if (totalPages && totalPages > 0) {
    const requiredPages = Math.ceil((totalPages * rules.min_pages_ratio) / 100);
    pageScore = Math.min(pagesViewed / requiredPages, 1) * 30;
  }

  return Math.min(Math.round(timeScore + scrollScore + pageScore), 100);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Verify the read event belongs to this user
  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('User not found', { status: 404 });

  const { data: existing } = await supabase!
    .from('read_events')
    .select('id, user_id, total_pages')
    .eq('id', id)
    .single();

  if (!existing || existing.user_id !== userRow.id) {
    return new Response('Not found', { status: 404 });
  }

  // Fetch completion rules
  const { data: rules } = await supabase!
    .from('completion_rules')
    .select('min_time_seconds, min_scroll_depth, min_pages_ratio')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .single();

  const effectiveRules = rules ?? {
    min_time_seconds: 30,
    min_scroll_depth: 70,
    min_pages_ratio: 80,
  };

  const totalPages = parsed.data.totalPages ?? existing.total_pages;

  const progress = computeProgress(
    parsed.data.durationSeconds,
    parsed.data.scrollDepth,
    parsed.data.pagesViewed,
    totalPages,
    effectiveRules
  );

  const updateData: Record<string, unknown> = {
    duration_seconds: parsed.data.durationSeconds,
    scroll_depth: parsed.data.scrollDepth,
    pages_viewed: parsed.data.pagesViewed,
    last_page: parsed.data.lastPage ?? 0,
    progress_percentage: progress,
  };

  if (totalPages) updateData.total_pages = totalPages;
  if (progress >= 100 && !existing.completed_at) {
    updateData.completed_at = new Date().toISOString();
  }

  const { error: dbError } = await supabase!
    .from('read_events')
    .update(updateData)
    .eq('id', id);

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({
    progress_percentage: progress,
    canAcknowledge: progress >= 100,
  });
}
```

---

## Route 6: Submit acknowledgement — `app/api/acknowledgements/route.ts`

**POST /api/acknowledgements**

Called when a user clicks "I have read this document". **Server-side validates** that the linked read event meets completion thresholds before accepting the acknowledgement — this prevents fake compliance.

```typescript
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/apiAuth';
import { env } from '@/lib/env';

const schema = z.object({
  documentId: z.string().uuid(),
  readEventId: z.string().uuid(),
  documentVersion: z.string().min(1),
});

export async function POST(req: Request) {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('User not found', { status: 404 });

  // ── Server-side completion validation ──────────────────────────
  // Fetch the read event and verify it belongs to this user + document
  const { data: readEvent } = await supabase!
    .from('read_events')
    .select('id, user_id, document_id, duration_seconds, scroll_depth, pages_viewed, total_pages, progress_percentage')
    .eq('id', parsed.data.readEventId)
    .single();

  if (!readEvent || readEvent.user_id !== userRow.id || readEvent.document_id !== parsed.data.documentId) {
    return NextResponse.json({ error: 'Invalid read event' }, { status: 400 });
  }

  // Fetch org completion rules
  const { data: rules } = await supabase!
    .from('completion_rules')
    .select('min_time_seconds, min_scroll_depth, min_pages_ratio')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .single();

  const effectiveRules = rules ?? {
    min_time_seconds: 30,
    min_scroll_depth: 70,
    min_pages_ratio: 80,
  };

  // Validate each threshold
  const failures: string[] = [];

  if ((readEvent.duration_seconds ?? 0) < effectiveRules.min_time_seconds) {
    failures.push(`Minimum reading time not met (${readEvent.duration_seconds ?? 0}s / ${effectiveRules.min_time_seconds}s required)`);
  }

  if ((readEvent.scroll_depth ?? 0) < effectiveRules.min_scroll_depth) {
    failures.push(`Minimum scroll depth not met (${readEvent.scroll_depth ?? 0}% / ${effectiveRules.min_scroll_depth}% required)`);
  }

  if (readEvent.total_pages && readEvent.total_pages > 0) {
    const requiredPages = Math.ceil((readEvent.total_pages * effectiveRules.min_pages_ratio) / 100);
    if ((readEvent.pages_viewed ?? 0) < requiredPages) {
      failures.push(`Not enough pages viewed (${readEvent.pages_viewed ?? 0} / ${requiredPages} required)`);
    }
  }

  if (failures.length > 0) {
    return NextResponse.json({
      error: 'Completion requirements not met',
      failures,
      progress_percentage: readEvent.progress_percentage ?? 0,
    }, { status: 422 });
  }
  // ── End validation ─────────────────────────────────────────────

  const { error: dbError } = await supabase!
    .from('acknowledgements')
    .insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: userRow.id,
      document_id: parsed.data.documentId,
      read_event_id: parsed.data.readEventId,
      document_version: parsed.data.documentVersion,
      acknowledged_at: new Date().toISOString(),
    });

  if (dbError) {
    // Duplicate ack (user already acknowledged this version) — treat as success
    if (dbError.code === '23505') {
      return NextResponse.json({ acknowledged: true }, { status: 200 });
    }
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ acknowledged: true }, { status: 201 });
}
```

---

## Route 7: Get my acknowledgements — `app/api/me/acknowledgements/route.ts`

**GET /api/me/acknowledgements**

```typescript
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiAuth';

export async function GET() {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('User not found', { status: 404 });

  const { data: acks } = await supabase!
    .from('acknowledgements')
    .select('document_id, document_version, acknowledged_at')
    .eq('user_id', userRow.id);

  return NextResponse.json(acks ?? []);
}
```

---

## Route 8: HR Compliance Dashboard — `app/api/admin/compliance/route.ts`

**GET /api/admin/compliance?documentId=xxx**

Returns per-user compliance status for all active policies (or a specific document). Uses the `user_policy_status` view. Only accessible to `admin` and `manager` roles.

```typescript
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const { supabase, error } = await requireRole('admin', 'manager');
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const documentId = searchParams.get('documentId');

  let query = supabase!
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID);

  if (documentId) {
    query = query.eq('document_id', documentId);
  }

  const { data, error: dbError } = await query;

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  // Aggregate summary
  const rows = data ?? [];
  const summary = {
    total: rows.length,
    completed: rows.filter((r) => r.completion_status === 'completed').length,
    in_progress: rows.filter((r) => r.completion_status === 'in_progress').length,
    not_started: rows.filter((r) => r.completion_status === 'not_started').length,
    overdue: rows.filter(
      (r) => r.completion_status !== 'completed' && r.deadline_at && new Date(r.deadline_at) < new Date()
    ).length,
  };

  return NextResponse.json({ summary, rows });
}
```

---

## Route 9: Compliance CSV Export — `app/api/admin/compliance/export/route.ts`

**GET /api/admin/compliance/export?documentId=xxx**

Downloads a CSV of compliance data for audit reporting.

```typescript
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const { supabase, error } = await requireRole('admin', 'manager');
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const documentId = searchParams.get('documentId');

  let query = supabase!
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID);

  if (documentId) {
    query = query.eq('document_id', documentId);
  }

  const { data } = await query;
  const rows = data ?? [];

  const headers = ['Employee', 'Email', 'Document', 'Status', 'Progress %', 'Time Spent (s)', 'Scroll Depth %', 'Pages Viewed', 'Total Pages', 'Acknowledged At', 'Deadline'];
  const csvRows = rows.map((r) =>
    [
      r.display_name,
      r.email,
      r.document_name,
      r.completion_status,
      r.progress_percentage,
      r.duration_seconds ?? 0,
      r.scroll_depth ?? 0,
      r.pages_viewed ?? 0,
      r.total_pages ?? '',
      r.acknowledged_at ?? '',
      r.deadline_at ?? '',
    ].join(',')
  );

  const csv = [headers.join(','), ...csvRows].join('\n');

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="compliance-report-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
```

---

## Route 10: Manage Deadlines — `app/api/admin/deadlines/route.ts`

**POST /api/admin/deadlines** — Set/update a deadline for a policy document.

```typescript
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

const schema = z.object({
  documentId: z.string().uuid(),
  deadlineAt: z.string().datetime(),
});

export async function POST(req: Request) {
  const { supabase, userRow, error } = await requireRole('admin', 'manager');
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { error: dbError } = await supabase!
    .from('policy_deadlines')
    .upsert({
      organization_id: env.DEFAULT_ORG_ID,
      document_id: parsed.data.documentId,
      deadline_at: parsed.data.deadlineAt,
      created_by: userRow!.id,
    }, { onConflict: 'organization_id,document_id' });

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
```

---

## Route 11: Daily Reminder Cron — `app/api/cron/send-reminders/route.ts`

**GET /api/cron/send-reminders**

Runs daily via Vercel Cron. Checks for users who haven't completed policies with deadlines and sends reminder emails. Escalates to managers if deadline is within 2 days or past due.

```typescript
import { NextResponse } from 'next/server';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  // Verify cron secret
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createSupabaseServerAdmin();

  // Fetch all non-completed user×document pairs that have a deadline
  const { data: incomplete } = await supabase
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .neq('completion_status', 'completed')
    .not('deadline_at', 'is', null);

  if (!incomplete || incomplete.length === 0) {
    return NextResponse.json({ sent: 0 });
  }

  const now = new Date();
  let sentCount = 0;

  for (const row of incomplete) {
    const deadline = new Date(row.deadline_at);
    const daysUntilDeadline = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    // Check if reminder was already sent today
    const { data: recentReminder } = await supabase
      .from('reminders')
      .select('id')
      .eq('user_id', row.user_id)
      .eq('document_id', row.document_id)
      .gte('sent_at', new Date(now.toISOString().slice(0, 10)).toISOString())
      .limit(1);

    if (recentReminder && recentReminder.length > 0) continue;

    // Send reminder email to user
    // TODO: Integrate with email service (SendGrid / Azure Communication Services)
    // await sendReminderEmail(row.email, row.document_name, row.deadline_at, row.progress_percentage);

    await supabase.from('reminders').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: row.user_id,
      document_id: row.document_id,
      reminder_type: 'email',
    });
    sentCount++;

    // Escalation: if deadline is within 2 days or past due, notify manager
    if (daysUntilDeadline <= 2) {
      // Find user's manager (users with role 'manager' in same org)
      const { data: managers } = await supabase
        .from('users')
        .select('id, email')
        .eq('organization_id', row.organization_id)
        .eq('role', 'manager');

      if (managers && managers.length > 0) {
        for (const manager of managers) {
          // TODO: Send escalation email to manager
          // await sendEscalationEmail(manager.email, row.display_name, row.document_name, daysUntilDeadline);

          await supabase.from('reminders').insert({
            organization_id: env.DEFAULT_ORG_ID,
            user_id: row.user_id,
            document_id: row.document_id,
            reminder_type: 'escalation',
            escalated_to: manager.id,
          });
        }
      }
    }
  }

  return NextResponse.json({ sent: sentCount });
}
```

---

## Route 12: SharePoint Sync Cron — `app/api/cron/sync-sharepoint/route.ts`

**GET /api/cron/sync-sharepoint**

Runs every 10 minutes via Vercel Cron. Syncs SharePoint folder contents to `policy_documents` so the `/api/policies` list endpoint doesn't need to hit Graph on every request.

```typescript
import { NextResponse } from 'next/server';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { listPoliciesFromSharePoint } from '@/services/graph/filesService';
import { fileTypeFromMime, fileTypeFromName } from '@/utils/fileUtils';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createSupabaseServerAdmin();
  const graphItems = await listPoliciesFromSharePoint();

  if (graphItems.length === 0) {
    return NextResponse.json({ synced: 0 });
  }

  const upsertRows = graphItems.map((item) => ({
    organization_id: env.DEFAULT_ORG_ID,
    sharepoint_item_id: item.id,
    name: item.name,
    file_type: item.file?.mimeType
      ? fileTypeFromMime(item.file.mimeType)
      : fileTypeFromName(item.name),
    version: item.eTag,
    is_active: true,
  }));

  const { error: dbError } = await supabase
    .from('policy_documents')
    .upsert(upsertRows, { onConflict: 'organization_id,sharepoint_item_id' });

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  // Mark documents not in SharePoint as inactive
  const activeIds = graphItems.map((item) => item.id);
  await supabase
    .from('policy_documents')
    .update({ is_active: false })
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .not('sharepoint_item_id', 'in', `(${activeIds.join(',')})`);

  return NextResponse.json({ synced: upsertRows.length });
}
```

---

## Acceptance Criteria

- [ ] `GET /api/policies` returns a JSON array of `PolicyFile` objects with `acknowledged: boolean`
- [ ] `GET /api/policies/[id]` proxies a PDF with `Content-Disposition: inline` and no raw Graph URL in response
- [ ] `GET /api/policies/[id]/html` returns `{ html: string }` for a DOCX file; fails gracefully for non-DOCX
- [ ] `POST /api/read-events` inserts a row and returns `{ readEventId, completionRules }`
- [ ] `PATCH /api/read-events/[id]` updates progress and returns `{ progress_percentage, canAcknowledge }`
- [ ] `PATCH /api/read-events/[id]` rejects updates for read events owned by other users (404)
- [ ] `POST /api/acknowledgements` **rejects** acknowledgement if completion thresholds are not met (422 with `failures` array)
- [ ] `POST /api/acknowledgements` succeeds only when `progress_percentage >= 100`; duplicate calls return 200
- [ ] `GET /api/admin/compliance` returns summary counts + per-user rows with `completion_status` (not_started / in_progress / completed)
- [ ] `GET /api/admin/compliance` returns 403 for non-admin/manager users
- [ ] `GET /api/admin/compliance/export` returns a valid CSV with compliance data
- [ ] `POST /api/admin/deadlines` creates/updates a deadline; returns 403 for non-admin
- [ ] `GET /api/cron/send-reminders` only runs with valid `CRON_SECRET`; logs reminders to `reminders` table
- [ ] `GET /api/cron/send-reminders` escalates to managers when deadline is within 2 days
- [ ] `GET /api/cron/sync-sharepoint` upserts SharePoint files and deactivates removed ones
- [ ] All routes return 401 when called without a valid session
- [ ] Zod validation on POST/PATCH routes returns 400 with error details for malformed payloads

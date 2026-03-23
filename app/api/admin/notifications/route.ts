import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const { supabase, error } = await requireRole('admin', 'manager');
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type');
  const limit = Math.min(Number(searchParams.get('limit') ?? 50), 200);

  let query = supabase!
    .from('notifications')
    .select(
      `
      id,
      user_id,
      document_id,
      type,
      channel,
      subject,
      sent_at,
      read_at
    `
    )
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .order('sent_at', { ascending: false })
    .limit(limit);

  if (type) query = query.eq('type', type);

  const { data, error: dbError } = await query;

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  // Get user details for display
  const userIds = [...new Set((data ?? []).map((n) => n.user_id))];
  const { data: users } = await supabase!
    .from('users')
    .select('id, email, display_name')
    .in('id', userIds);

  const userMap = new Map((users ?? []).map((u) => [u.id, u]));

  // Get document names
  const docIds = [...new Set((data ?? []).filter((n) => n.document_id).map((n) => n.document_id))];
  const { data: docs } =
    docIds.length > 0
      ? await supabase!.from('policy_documents').select('id, name').in('id', docIds)
      : { data: [] };

  const docMap = new Map((docs ?? []).map((d) => [d.id, d.name]));

  const rows = (data ?? []).map((n) => ({
    ...n,
    user_email: userMap.get(n.user_id)?.email ?? 'Unknown',
    user_name: userMap.get(n.user_id)?.display_name ?? 'Unknown',
    document_name: n.document_id ? (docMap.get(n.document_id) ?? 'Unknown') : null,
  }));

  // Summary counts
  const summary = {
    total: rows.length,
    reminders: rows.filter((r) => r.type === 'reminder').length,
    escalations: rows.filter((r) => r.type === 'escalation').length,
    new_policy_alerts: rows.filter((r) => r.type === 'new_policy').length,
    onboarding: rows.filter((r) => r.type === 'onboarding').length,
  };

  return NextResponse.json({ summary, rows });
}

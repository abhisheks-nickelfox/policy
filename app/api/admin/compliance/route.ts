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

  const rows = data ?? [];
  const summary = {
    total: rows.length,
    completed: rows.filter((r) => r.completion_status === 'completed').length,
    in_progress: rows.filter((r) => r.completion_status === 'in_progress').length,
    not_started: rows.filter((r) => r.completion_status === 'not_started').length,
    overdue: rows.filter(
      (r) =>
        r.completion_status !== 'completed' && r.deadline_at && new Date(r.deadline_at) < new Date()
    ).length,
  };

  return NextResponse.json({ summary, rows });
}

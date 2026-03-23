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

  const headers = [
    'Employee',
    'Email',
    'Document',
    'Status',
    'Progress %',
    'Time Spent (s)',
    'Scroll Depth %',
    'Pages Viewed',
    'Total Pages',
    'Acknowledged At',
    'Deadline',
  ];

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

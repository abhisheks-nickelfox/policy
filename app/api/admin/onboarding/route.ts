import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

export async function GET() {
  const { supabase, error } = await requireRole('admin', 'manager');
  if (error) return error;

  // Fetch new employees (onboarded within last 14 days)
  const { data: newEmployees, error: dbError } = await supabase!
    .from('new_employee_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .order('onboarded_at', { ascending: false });

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  const rows = newEmployees ?? [];

  const summary = {
    total_new: rows.length,
    fully_onboarded: rows.filter((r) => r.onboarding_progress >= 100).length,
    in_progress: rows.filter((r) => r.onboarding_progress > 0 && r.onboarding_progress < 100)
      .length,
    not_started: rows.filter(
      (r) => r.onboarding_progress === 0 || (r.acknowledged_count === 0 && r.total_policies > 0)
    ).length,
  };

  return NextResponse.json({ summary, rows });
}

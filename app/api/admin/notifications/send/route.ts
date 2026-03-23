import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

export async function POST() {
  const { supabase, error } = await requireRole('admin', 'manager');
  if (error) return error;

  // Get all incomplete policy assignments
  const { data: incomplete } = await supabase!
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .neq('completion_status', 'completed');

  if (!incomplete || incomplete.length === 0) {
    return NextResponse.json({ sent: 0, message: 'No pending policies found' });
  }

  const now = new Date();
  const todayStart = new Date(now.toISOString().slice(0, 10)).toISOString();
  let sentCount = 0;

  for (const row of incomplete) {
    // Skip if reminder already sent today for this user+doc
    const { data: existing } = await supabase!
      .from('notifications')
      .select('id')
      .eq('user_id', row.user_id)
      .eq('document_id', row.document_id)
      .eq('type', 'reminder')
      .gte('sent_at', todayStart)
      .limit(1);

    if (existing && existing.length > 0) continue;

    // Create reminder notification
    await supabase!.from('notifications').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: row.user_id,
      document_id: row.document_id,
      type: 'reminder',
      subject: `Reminder: Please read ${row.document_name}`,
    });

    // Also log in reminders table for backward compat
    await supabase!.from('reminders').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: row.user_id,
      document_id: row.document_id,
      reminder_type: 'email',
    });

    sentCount++;

    // Escalate if deadline is within 2 days or overdue
    if (row.deadline_at) {
      const deadline = new Date(row.deadline_at);
      const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (daysLeft <= 2) {
        const { data: managers } = await supabase!
          .from('users')
          .select('id')
          .eq('organization_id', env.DEFAULT_ORG_ID)
          .eq('role', 'manager');

        for (const mgr of managers ?? []) {
          await supabase!.from('notifications').insert({
            organization_id: env.DEFAULT_ORG_ID,
            user_id: row.user_id,
            document_id: row.document_id,
            type: 'escalation',
            subject: `Escalation: ${row.display_name} has not completed ${row.document_name}`,
          });

          await supabase!.from('reminders').insert({
            organization_id: env.DEFAULT_ORG_ID,
            user_id: row.user_id,
            document_id: row.document_id,
            reminder_type: 'escalation',
            escalated_to: mgr.id,
          });
        }
      }
    }
  }

  return NextResponse.json({ sent: sentCount, total_pending: incomplete.length });
}

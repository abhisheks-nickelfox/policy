import { NextResponse } from 'next/server';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createSupabaseServerAdmin();
  const now = new Date();
  const todayStart = new Date(now.toISOString().slice(0, 10)).toISOString();
  let sentCount = 0;

  // ── 1. Reminders for incomplete policies with deadlines ──
  const { data: incomplete } = await supabase
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .neq('completion_status', 'completed')
    .not('deadline_at', 'is', null);

  for (const row of incomplete ?? []) {
    const deadline = new Date(row.deadline_at);
    const daysUntilDeadline = Math.ceil(
      (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    // Check if reminder was already sent today
    const { data: recent } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', row.user_id)
      .eq('document_id', row.document_id)
      .eq('type', 'reminder')
      .gte('sent_at', todayStart)
      .limit(1);

    if (recent && recent.length > 0) continue;

    // Send reminder
    await supabase.from('notifications').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: row.user_id,
      document_id: row.document_id,
      type: 'reminder',
      subject: `Reminder: Please read ${row.document_name} (due ${deadline.toLocaleDateString()})`,
    });

    await supabase.from('reminders').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: row.user_id,
      document_id: row.document_id,
      reminder_type: 'email',
    });
    sentCount++;

    // Escalation: if deadline is within 2 days or past due
    if (daysUntilDeadline <= 2) {
      const { data: managers } = await supabase
        .from('users')
        .select('id')
        .eq('organization_id', row.organization_id)
        .eq('role', 'manager');

      for (const manager of managers ?? []) {
        await supabase.from('notifications').insert({
          organization_id: env.DEFAULT_ORG_ID,
          user_id: row.user_id,
          document_id: row.document_id,
          type: 'escalation',
          subject: `Escalation: ${row.display_name} has not completed ${row.document_name}`,
        });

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

  // ── 2. Reminders for ALL unread policies (even without deadlines) ──
  const { data: allUnread } = await supabase
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .neq('completion_status', 'completed')
    .is('deadline_at', null);

  for (const row of allUnread ?? []) {
    const { data: recent } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', row.user_id)
      .eq('document_id', row.document_id)
      .eq('type', 'reminder')
      .gte('sent_at', todayStart)
      .limit(1);

    if (recent && recent.length > 0) continue;

    await supabase.from('notifications').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: row.user_id,
      document_id: row.document_id,
      type: 'reminder',
      subject: `You have a pending policy: ${row.document_name}`,
    });
    sentCount++;
  }

  // ── 3. Onboarding welcome for new employees (first login, no welcome sent yet) ──
  const { data: newUsers } = await supabase
    .from('users')
    .select('id, display_name')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .gte('onboarded_at', new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());

  for (const user of newUsers ?? []) {
    const { data: existing } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', user.id)
      .eq('type', 'onboarding')
      .limit(1);

    if (existing && existing.length > 0) continue;

    const { count } = await supabase
      .from('policy_documents')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', env.DEFAULT_ORG_ID)
      .eq('is_active', true);

    await supabase.from('notifications').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: user.id,
      type: 'onboarding',
      subject: `Welcome ${user.display_name}! You have ${count ?? 0} policies to review`,
    });
    sentCount++;
  }

  return NextResponse.json({ sent: sentCount });
}

import { NextResponse } from 'next/server';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createSupabaseServerAdmin();

  // Fetch all active employees with pending policies
  const { data: users } = await supabase
    .from('users')
    .select('id, email, display_name')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .eq('role', 'employee');

  const { data: docs } = await supabase
    .from('policy_documents')
    .select('id, name, file_type')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .eq('is_active', true);

  const { data: acks } = await supabase
    .from('acknowledgements')
    .select('user_id, document_id, document_version');

  const { data: deadlines } = await supabase
    .from('policy_deadlines')
    .select('document_id, deadline_at')
    .eq('organization_id', env.DEFAULT_ORG_ID);

  const deadlineMap = new Map((deadlines ?? []).map((d) => [d.document_id, d.deadline_at]));

  let digestsSent = 0;

  for (const user of users ?? []) {
    const userAckDocIds = new Set(
      (acks ?? []).filter((a) => a.user_id === user.id).map((a) => a.document_id)
    );

    const pending = (docs ?? []).filter((d) => !userAckDocIds.has(d.id));
    if (pending.length === 0) continue;

    const overdue = pending.filter((d) => {
      const dl = deadlineMap.get(d.id);
      return dl && new Date(dl).getTime() < Date.now();
    });

    const upcoming = pending.filter((d) => {
      const dl = deadlineMap.get(d.id);
      if (!dl) return false;
      const diff = new Date(dl).getTime() - Date.now();
      return diff > 0 && diff < 7 * 24 * 60 * 60 * 1000;
    });

    // Build email HTML
    const html = buildDigestEmail({
      name: user.display_name ?? user.email,
      totalPending: pending.length,
      overdue,
      upcoming,
      pending,
    });

    // Log the digest notification to DB
    await supabase.from('notifications').insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: user.id,
      type: 'weekly_digest',
      subject: `Your weekly policy digest — ${pending.length} ${pending.length === 1 ? 'policy' : 'policies'} pending`,
      // email_html: html — store if you have an email_html column
    });

    // TODO: Send via email provider (Resend, SendGrid, etc.)
    // Example with Resend:
    // await resend.emails.send({
    //   from: 'policies@nickelfox.com',
    //   to: user.email,
    //   subject: `Your weekly policy digest — ${pending.length} policies pending`,
    //   html,
    // });

    console.log(`[weekly-digest] Would send to ${user.email}:\n${html.slice(0, 200)}...`);
    digestsSent++;
  }

  return NextResponse.json({ digestsSent });
}

function buildDigestEmail({
  name,
  totalPending,
  overdue,
  upcoming,
  pending,
}: {
  name: string;
  totalPending: number;
  overdue: { id: string; name: string }[];
  upcoming: { id: string; name: string }[];
  pending: { id: string; name: string }[];
}) {
  const baseUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';

  const policyRows = (policies: { id: string; name: string }[], badge?: string) =>
    policies
      .map(
        (p) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #f0f0f0;">
          <a href="${baseUrl}/policies" style="color:#6366f1;text-decoration:none;font-weight:500;">${p.name}</a>
          ${badge ? `<span style="margin-left:8px;font-size:11px;background:#fee2e2;color:#dc2626;padding:2px 8px;border-radius:99px;">${badge}</span>` : ''}
        </td>
      </tr>`
      )
      .join('');

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.1);">
    <!-- Header -->
    <div style="background:#6366f1;padding:32px 40px;">
      <h1 style="margin:0;color:white;font-size:22px;font-weight:700;">NFX Policies</h1>
      <p style="margin:6px 0 0;color:rgba(255,255,255,.8);font-size:14px;">Weekly Policy Digest</p>
    </div>

    <!-- Body -->
    <div style="padding:32px 40px;">
      <p style="margin:0 0 20px;color:#374151;font-size:15px;">Hi ${name},</p>
      <p style="margin:0 0 24px;color:#6b7280;font-size:14px;">
        You have <strong style="color:#111827;">${totalPending} ${totalPending === 1 ? 'policy' : 'policies'}</strong> waiting for your acknowledgement.
      </p>

      ${
        overdue.length > 0
          ? `
      <h3 style="margin:0 0 12px;color:#dc2626;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">⚠ Overdue</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">${policyRows(overdue, 'Overdue')}</table>
      `
          : ''
      }

      ${
        upcoming.length > 0
          ? `
      <h3 style="margin:0 0 12px;color:#d97706;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">⏰ Due This Week</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">${policyRows(upcoming, 'Due soon')}</table>
      `
          : ''
      }

      ${
        pending.length > 0
          ? `
      <h3 style="margin:0 0 12px;color:#374151;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;">📄 All Pending</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">${policyRows(pending)}</table>
      `
          : ''
      }

      <a href="${baseUrl}/policies" style="display:inline-block;background:#6366f1;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;font-weight:600;">
        Review Policies →
      </a>
    </div>

    <!-- Footer -->
    <div style="padding:20px 40px;border-top:1px solid #f0f0f0;background:#f9fafb;">
      <p style="margin:0;color:#9ca3af;font-size:12px;">Nickelfox Internal · NFX Policies · <a href="${baseUrl}/policies" style="color:#9ca3af;">Unsubscribe</a></p>
    </div>
  </div>
</body>
</html>`;
}

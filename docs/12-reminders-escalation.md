# Task 12 — Reminders & Escalation System

## Goal

Implement an automated reminder and escalation system that ensures employees actually complete their policy reading. The system runs as a daily Vercel Cron job, sends email reminders to non-compliant users, and escalates to managers when deadlines approach.

**Prerequisite**: Complete tasks 04 (database — `reminders`, `policy_deadlines` tables), 06 (API routes — cron endpoints), and 11 (HR dashboard — deadline management UI).

---

## Files to Create

- `services/email/emailService.ts` — email sending abstraction
- `services/email/templates/reminderEmail.ts` — reminder email template
- `services/email/templates/escalationEmail.ts` — escalation email template
- `lib/reminderEngine.ts` — core reminder logic (used by cron route)

---

## Architecture

```
Daily Cron (9 AM UTC)
  │
  ├─ Query: user_policy_status WHERE status != 'completed' AND deadline IS NOT NULL
  │
  ├─ For each incomplete user×document:
  │   │
  │   ├─ Skip if reminder already sent today (dedup via reminders table)
  │   │
  │   ├─ Calculate days_until_deadline
  │   │
  │   ├─ Send reminder email to employee
  │   │   └─ Include: document name, progress %, deadline date, link to viewer
  │   │
  │   ├─ If days_until_deadline <= 2:
  │   │   └─ Send escalation email to manager(s)
  │   │       └─ Include: employee name, document, progress %, deadline
  │   │
  │   └─ Log to reminders table (type: 'email' or 'escalation')
  │
  └─ Return { sent: N }
```

---

## Step-by-Step Tasks

### 1. Email Service Abstraction — `services/email/emailService.ts`

Pluggable email sender. Default implementation uses a placeholder — replace with SendGrid, Azure Communication Services, or Resend in production.

```typescript
export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  // TODO: Replace with your email provider
  //
  // Option A — SendGrid:
  //   import sgMail from '@sendgrid/mail';
  //   sgMail.setApiKey(process.env.SENDGRID_API_KEY!);
  //   await sgMail.send({ from: 'noreply@nickelfox.com', ...payload });
  //
  // Option B — Azure Communication Services:
  //   import { EmailClient } from '@azure/communication-email';
  //   const client = new EmailClient(process.env.AZURE_COMM_CONNECTION_STRING!);
  //   await client.beginSend({ senderAddress: 'noreply@nickelfox.com', ... });
  //
  // Option C — Resend:
  //   import { Resend } from 'resend';
  //   const resend = new Resend(process.env.RESEND_API_KEY!);
  //   await resend.emails.send({ from: 'noreply@nickelfox.com', ...payload });

  console.log(`[EMAIL] To: ${payload.to} | Subject: ${payload.subject}`);
  return true;
}
```

### 2. Reminder Email Template — `services/email/templates/reminderEmail.ts`

```typescript
interface ReminderEmailData {
  employeeName: string;
  documentName: string;
  progressPercentage: number;
  deadlineDate: string;
  viewerUrl: string;
}

export function buildReminderEmail(data: ReminderEmailData) {
  const daysLeft = Math.ceil(
    (new Date(data.deadlineDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );

  const urgency = daysLeft <= 1 ? 'URGENT: ' : daysLeft <= 3 ? 'Reminder: ' : '';

  return {
    subject: `${urgency}Policy "${data.documentName}" requires your attention`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Policy Reading Required</h2>
        <p>Hi ${data.employeeName},</p>
        <p>
          You have not yet completed reading <strong>"${data.documentName}"</strong>.
        </p>

        <div style="background: #f5f5f5; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-size: 14px; color: #666;">Your progress</p>
          <div style="background: #e0e0e0; border-radius: 4px; height: 8px; overflow: hidden;">
            <div style="background: ${data.progressPercentage >= 70 ? '#22c55e' : '#3b82f6'}; height: 100%; width: ${data.progressPercentage}%; border-radius: 4px;"></div>
          </div>
          <p style="margin: 8px 0 0 0; font-size: 20px; font-weight: bold;">${data.progressPercentage}% complete</p>
        </div>

        <p>
          <strong>Deadline:</strong> ${new Date(data.deadlineDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          ${daysLeft <= 2 ? `<span style="color: #ef4444; font-weight: bold;"> (${daysLeft <= 0 ? 'OVERDUE' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining`})</span>` : ''}
        </p>

        <a href="${data.viewerUrl}" style="display: inline-block; background: #3b82f6; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 500; margin-top: 16px;">
          Continue Reading
        </a>

        <p style="margin-top: 24px; font-size: 12px; color: #999;">
          This is an automated reminder from the NFX Policy Compliance system.
        </p>
      </div>
    `,
  };
}
```

### 3. Escalation Email Template — `services/email/templates/escalationEmail.ts`

```typescript
interface EscalationEmailData {
  managerName: string;
  employeeName: string;
  employeeEmail: string;
  documentName: string;
  progressPercentage: number;
  deadlineDate: string;
  dashboardUrl: string;
}

export function buildEscalationEmail(data: EscalationEmailData) {
  const daysLeft = Math.ceil(
    (new Date(data.deadlineDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );

  return {
    subject: `Escalation: ${data.employeeName} has not completed "${data.documentName}"`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Policy Compliance Escalation</h2>
        <p>Hi ${data.managerName},</p>
        <p>
          This is an escalation notice. The following team member has not completed a required policy document:
        </p>

        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <table style="width: 100%; font-size: 14px;">
            <tr>
              <td style="padding: 4px 0; color: #666;">Employee</td>
              <td style="padding: 4px 0; font-weight: bold;">${data.employeeName} (${data.employeeEmail})</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #666;">Document</td>
              <td style="padding: 4px 0; font-weight: bold;">${data.documentName}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #666;">Progress</td>
              <td style="padding: 4px 0; font-weight: bold;">${data.progressPercentage}%</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #666;">Deadline</td>
              <td style="padding: 4px 0; font-weight: bold; color: ${daysLeft <= 0 ? '#ef4444' : '#1a1a1a'};">
                ${new Date(data.deadlineDate).toLocaleDateString()}
                ${daysLeft <= 0 ? ' (OVERDUE)' : ` (${daysLeft} day${daysLeft === 1 ? '' : 's'} left)`}
              </td>
            </tr>
          </table>
        </div>

        <p>
          Please follow up with ${data.employeeName} to ensure compliance before the deadline.
        </p>

        <a href="${data.dashboardUrl}" style="display: inline-block; background: #1a1a1a; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 500; margin-top: 16px;">
          View Compliance Dashboard
        </a>

        <p style="margin-top: 24px; font-size: 12px; color: #999;">
          This is an automated escalation from the NFX Policy Compliance system.
        </p>
      </div>
    `,
  };
}
```

### 4. Reminder Engine — `lib/reminderEngine.ts`

Core logic used by the cron route. Extracted so it can be unit tested independently.

```typescript
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { sendEmail } from '@/services/email/emailService';
import { buildReminderEmail } from '@/services/email/templates/reminderEmail';
import { buildEscalationEmail } from '@/services/email/templates/escalationEmail';
import { env } from '@/lib/env';

interface ReminderResult {
  reminders_sent: number;
  escalations_sent: number;
  errors: string[];
}

export async function runReminderCycle(): Promise<ReminderResult> {
  const supabase = createSupabaseServerAdmin();
  const result: ReminderResult = { reminders_sent: 0, escalations_sent: 0, errors: [] };

  const baseUrl = process.env.NEXTAUTH_URL ?? 'https://policies.nickelfox.com';

  // Fetch all non-completed user×document pairs with a deadline
  const { data: incomplete } = await supabase
    .from('user_policy_status')
    .select('*')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .neq('completion_status', 'completed')
    .not('deadline_at', 'is', null);

  if (!incomplete || incomplete.length === 0) return result;

  const today = new Date().toISOString().slice(0, 10);

  for (const row of incomplete) {
    const deadline = new Date(row.deadline_at);
    const daysUntilDeadline = Math.ceil(
      (deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );

    // ── Dedup: skip if reminder already sent today ──
    const { data: recentReminder } = await supabase
      .from('reminders')
      .select('id')
      .eq('user_id', row.user_id)
      .eq('document_id', row.document_id)
      .eq('reminder_type', 'email')
      .gte('sent_at', `${today}T00:00:00Z`)
      .limit(1);

    if (recentReminder && recentReminder.length > 0) continue;

    // ── Send reminder to employee ──
    try {
      const emailData = buildReminderEmail({
        employeeName: row.display_name ?? row.email,
        documentName: row.document_name,
        progressPercentage: row.progress_percentage ?? 0,
        deadlineDate: row.deadline_at,
        viewerUrl: `${baseUrl}/policies`,
      });

      await sendEmail({ to: row.email, ...emailData });

      await supabase.from('reminders').insert({
        organization_id: env.DEFAULT_ORG_ID,
        user_id: row.user_id,
        document_id: row.document_id,
        reminder_type: 'email',
      });

      result.reminders_sent++;
    } catch (err) {
      result.errors.push(`Failed to send reminder to ${row.email}: ${String(err)}`);
    }

    // ── Escalation: notify managers if deadline within 2 days ──
    if (daysUntilDeadline <= 2) {
      // Check if escalation already sent today
      const { data: recentEscalation } = await supabase
        .from('reminders')
        .select('id')
        .eq('user_id', row.user_id)
        .eq('document_id', row.document_id)
        .eq('reminder_type', 'escalation')
        .gte('sent_at', `${today}T00:00:00Z`)
        .limit(1);

      if (recentEscalation && recentEscalation.length > 0) continue;

      const { data: managers } = await supabase
        .from('users')
        .select('id, email, display_name')
        .eq('organization_id', row.organization_id)
        .in('role', ['manager', 'admin']);

      if (managers && managers.length > 0) {
        for (const manager of managers) {
          try {
            const emailData = buildEscalationEmail({
              managerName: manager.display_name ?? manager.email,
              employeeName: row.display_name ?? row.email,
              employeeEmail: row.email,
              documentName: row.document_name,
              progressPercentage: row.progress_percentage ?? 0,
              deadlineDate: row.deadline_at,
              dashboardUrl: `${baseUrl}/admin/compliance?documentId=${row.document_id}`,
            });

            await sendEmail({ to: manager.email, ...emailData });

            await supabase.from('reminders').insert({
              organization_id: env.DEFAULT_ORG_ID,
              user_id: row.user_id,
              document_id: row.document_id,
              reminder_type: 'escalation',
              escalated_to: manager.id,
            });

            result.escalations_sent++;
          } catch (err) {
            result.errors.push(
              `Failed to send escalation to ${manager.email} for ${row.email}: ${String(err)}`
            );
          }
        }
      }
    }
  }

  return result;
}
```

### 5. Update Cron Route to Use Engine

The cron route in `app/api/cron/send-reminders/route.ts` (defined in Task 06) should call the reminder engine:

```typescript
import { NextResponse } from 'next/server';
import { runReminderCycle } from '@/lib/reminderEngine';

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const result = await runReminderCycle();
  return NextResponse.json(result);
}
```

---

## Escalation Rules

| Condition | Action |
|-----------|--------|
| Deadline exists + user hasn't completed | Send daily reminder email to user |
| Deadline within 2 days + not completed | Send reminder to user **AND** escalation to all managers |
| Deadline passed + not completed | Send URGENT reminder to user + escalation with "OVERDUE" label |
| Reminder already sent today | Skip (dedup via `reminders` table `sent_at` check) |

---

## Environment Variables Required

| Variable | Purpose |
|----------|---------|
| `CRON_SECRET` | Protects cron routes from unauthorized access |
| `NEXTAUTH_URL` | Base URL for links in emails |
| Email provider credentials (choose one): | |
| `SENDGRID_API_KEY` | If using SendGrid |
| `AZURE_COMM_CONNECTION_STRING` | If using Azure Communication Services |
| `RESEND_API_KEY` | If using Resend |

---

## Acceptance Criteria

- [ ] `runReminderCycle()` queries `user_policy_status` view for incomplete items with deadlines
- [ ] Reminders are deduped — same user×document×type never receives two emails in one day
- [ ] Reminder emails include: document name, progress percentage, deadline date, and a "Continue Reading" link
- [ ] Escalation emails are sent to all managers when deadline is within 2 days
- [ ] Escalation emails include: employee name/email, document, progress %, deadline, and a link to the compliance dashboard
- [ ] Overdue items are flagged with "URGENT" in the subject line
- [ ] All sent reminders and escalations are logged to the `reminders` table
- [ ] Cron route returns `{ reminders_sent, escalations_sent, errors }` summary
- [ ] Email service is abstracted — swapping provider requires only changing `emailService.ts`
- [ ] `CRON_SECRET` validation prevents unauthorized trigger of the cron route

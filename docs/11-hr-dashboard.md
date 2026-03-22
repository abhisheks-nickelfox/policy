# Task 11 — HR Compliance Dashboard

## Goal

Build an admin-only dashboard where HR and managers can see real-time compliance status across all employees and policy documents. Includes summary stats, per-user detail table, filtering, deadline management, and CSV export.

**Prerequisite**: Complete tasks 06 (API routes — admin endpoints), 07 (UI components), and 09 (state & queries — compliance hook).

---

## Files to Create

- `app/(dashboard)/admin/compliance/page.tsx`
- `app/(dashboard)/admin/compliance/layout.tsx`
- `features/compliance/components/ComplianceSummaryCards.tsx`
- `features/compliance/components/ComplianceTable.tsx`
- `features/compliance/components/ComplianceFilters.tsx`
- `features/compliance/components/StatusBadge.tsx`
- `features/compliance/components/DeadlineModal.tsx`
- `features/compliance/components/ExportButton.tsx`

---

## Step-by-Step Tasks

### 1. Admin Layout Guard — `app/(dashboard)/admin/compliance/layout.tsx`

Restricts the compliance dashboard to `admin` and `manager` roles. Non-authorized users see a 403 message.

```typescript
import { auth } from '@/lib/auth';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { redirect } from 'next/navigation';

export default async function ComplianceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.accessToken) redirect('/login');

  const supabase = createSupabaseServerAdmin();
  const { data: user } = await supabase
    .from('users')
    .select('role')
    .eq('azure_object_id', session.user.azureOid)
    .single();

  if (!user || !['admin', 'manager'].includes(user.role)) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-text-secondary">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
```

### 2. Compliance Page — `app/(dashboard)/admin/compliance/page.tsx`

```typescript
import { ComplianceDashboard } from '@/features/compliance/components/ComplianceDashboard';

export const metadata = { title: 'Compliance Dashboard — NFX' };

export default function CompliancePage() {
  return (
    <div className="px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Compliance Dashboard</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Track employee policy reading progress and acknowledgement status.
        </p>
      </div>
      <ComplianceDashboard />
    </div>
  );
}
```

### 3. Summary Cards — `features/compliance/components/ComplianceSummaryCards.tsx`

Displays four stat cards at the top: Total, Completed, In Progress, Not Started, plus Overdue count.

```typescript
'use client';

import { Card } from '@/components/ui/Card';
import type { ComplianceSummary } from '@/features/policies/queries/complianceQueries';

interface ComplianceSummaryCardsProps {
  summary: ComplianceSummary;
}

export function ComplianceSummaryCards({ summary }: ComplianceSummaryCardsProps) {
  const cards = [
    {
      label: 'Total Assignments',
      value: summary.total,
      color: 'text-text-primary',
    },
    {
      label: 'Completed',
      value: summary.completed,
      color: 'text-status-read',
    },
    {
      label: 'In Progress',
      value: summary.in_progress,
      color: 'text-accent',
    },
    {
      label: 'Not Started',
      value: summary.not_started,
      color: 'text-text-secondary',
    },
    {
      label: 'Overdue',
      value: summary.overdue,
      color: 'text-status-unread',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => (
        <Card key={card.label}>
          <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">
            {card.label}
          </p>
          <p className={`mt-2 text-3xl font-bold tabular-nums ${card.color}`}>
            {card.value}
          </p>
        </Card>
      ))}
    </div>
  );
}
```

### 4. Status Badge — `features/compliance/components/StatusBadge.tsx`

```typescript
import { Badge } from '@/components/ui/Badge';

type CompletionStatus = 'not_started' | 'in_progress' | 'completed';

const STATUS_CONFIG: Record<CompletionStatus, { variant: string; label: string }> = {
  not_started: { variant: 'unread', label: 'Not Started' },
  in_progress: { variant: 'warning', label: 'In Progress' },
  completed: { variant: 'read', label: 'Completed' },
};

interface StatusBadgeProps {
  status: CompletionStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  return <Badge variant={config.variant} label={config.label} />;
}
```

### 5. Compliance Filters — `features/compliance/components/ComplianceFilters.tsx`

Filter by document and by completion status.

```typescript
'use client';

import { usePolicies } from '@/features/policies/hooks/usePolicies';

interface ComplianceFiltersProps {
  selectedDocumentId: string | undefined;
  selectedStatus: string | undefined;
  onDocumentChange: (id: string | undefined) => void;
  onStatusChange: (status: string | undefined) => void;
}

export function ComplianceFilters({
  selectedDocumentId,
  selectedStatus,
  onDocumentChange,
  onStatusChange,
}: ComplianceFiltersProps) {
  const { data: policies } = usePolicies();

  return (
    <div className="flex flex-wrap gap-3">
      <select
        className="rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-text-primary"
        value={selectedDocumentId ?? ''}
        onChange={(e) => onDocumentChange(e.target.value || undefined)}
      >
        <option value="">All Documents</option>
        {policies?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      <select
        className="rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-text-primary"
        value={selectedStatus ?? ''}
        onChange={(e) => onStatusChange(e.target.value || undefined)}
      >
        <option value="">All Statuses</option>
        <option value="not_started">Not Started</option>
        <option value="in_progress">In Progress</option>
        <option value="completed">Completed</option>
      </select>
    </div>
  );
}
```

### 6. Compliance Table — `features/compliance/components/ComplianceTable.tsx`

Per-user detail table showing name, document, status, progress %, time spent, and deadline.

```typescript
'use client';

import { StatusBadge } from './StatusBadge';
import type { ComplianceRow } from '@/features/policies/queries/complianceQueries';

interface ComplianceTableProps {
  rows: ComplianceRow[];
  statusFilter?: string;
}

export function ComplianceTable({ rows, statusFilter }: ComplianceTableProps) {
  const filtered = statusFilter
    ? rows.filter((r) => r.completion_status === statusFilter)
    : rows;

  if (filtered.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-text-secondary">
        No matching records found.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-xs uppercase tracking-wide text-text-secondary">
          <tr>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Document</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Progress</th>
            <th className="px-4 py-3 text-right">Time Spent</th>
            <th className="px-4 py-3 text-right">Scroll %</th>
            <th className="px-4 py-3 text-right">Pages</th>
            <th className="px-4 py-3">Acknowledged</th>
            <th className="px-4 py-3">Deadline</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filtered.map((row) => {
            const isOverdue =
              row.completion_status !== 'completed' &&
              row.deadline_at &&
              new Date(row.deadline_at) < new Date();

            return (
              <tr
                key={`${row.user_id}-${row.document_id}`}
                className={isOverdue ? 'bg-status-unread/5' : ''}
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-text-primary">{row.display_name}</p>
                  <p className="text-xs text-text-secondary">{row.email}</p>
                </td>
                <td className="px-4 py-3 text-text-primary">{row.document_name}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.completion_status} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  <div className="flex items-center justify-end gap-2">
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                      <div
                        className={`h-full rounded-full ${
                          row.progress_percentage >= 100
                            ? 'bg-status-read'
                            : 'bg-accent'
                        }`}
                        style={{ width: `${Math.min(row.progress_percentage, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs">{row.progress_percentage}%</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                  {row.duration_seconds
                    ? `${Math.floor(row.duration_seconds / 60)}m ${row.duration_seconds % 60}s`
                    : '—'}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                  {row.scroll_depth != null ? `${row.scroll_depth}%` : '—'}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                  {row.pages_viewed != null && row.total_pages
                    ? `${row.pages_viewed}/${row.total_pages}`
                    : '—'}
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  {row.acknowledged_at
                    ? new Date(row.acknowledged_at).toLocaleDateString()
                    : '—'}
                </td>
                <td className="px-4 py-3">
                  {row.deadline_at ? (
                    <span className={isOverdue ? 'font-medium text-status-unread' : 'text-text-secondary'}>
                      {new Date(row.deadline_at).toLocaleDateString()}
                      {isOverdue && ' (overdue)'}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
```

### 7. Export Button — `features/compliance/components/ExportButton.tsx`

```typescript
'use client';

import { Button } from '@/components/ui/Button';

interface ExportButtonProps {
  documentId?: string;
}

export function ExportButton({ documentId }: ExportButtonProps) {
  function handleExport() {
    const url = documentId
      ? `/api/admin/compliance/export?documentId=${documentId}`
      : '/api/admin/compliance/export';

    // Trigger browser download
    const link = document.createElement('a');
    link.href = url;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <Button variant="secondary" size="sm" onClick={handleExport}>
      Export CSV
    </Button>
  );
}
```

### 8. Deadline Modal — `features/compliance/components/DeadlineModal.tsx`

Allows HR to set a deadline for a specific policy document.

```typescript
'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface DeadlineModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentId: string;
  documentName: string;
  currentDeadline?: string | null;
}

export function DeadlineModal({
  isOpen,
  onClose,
  documentId,
  documentName,
  currentDeadline,
}: DeadlineModalProps) {
  const [deadline, setDeadline] = useState(
    currentDeadline ? currentDeadline.slice(0, 10) : ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    if (!deadline) return;
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/admin/deadlines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId,
          deadlineAt: new Date(deadline).toISOString(),
        }),
      });

      if (res.ok) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Set Deadline" size="sm">
      <div className="space-y-4 p-6">
        <p className="text-sm text-text-secondary">
          Set a compliance deadline for <strong>{documentName}</strong>. Employees
          who haven't completed reading will receive daily email reminders, with
          escalation to managers when the deadline is within 2 days.
        </p>

        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            Deadline Date
          </label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-text-primary"
            min={new Date().toISOString().slice(0, 10)}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={!deadline || isSubmitting}
          >
            Save Deadline
          </Button>
        </div>
      </div>
    </Modal>
  );
}
```

### 9. Dashboard Orchestrator — `features/compliance/components/ComplianceDashboard.tsx`

Ties all pieces together.

```typescript
'use client';

import { useState } from 'react';
import { useCompliance } from '@/features/policies/hooks/useCompliance';
import { ComplianceSummaryCards } from './ComplianceSummaryCards';
import { ComplianceFilters } from './ComplianceFilters';
import { ComplianceTable } from './ComplianceTable';
import { ExportButton } from './ExportButton';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export function ComplianceDashboard() {
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | undefined>();
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();

  const { data, isLoading, error } = useCompliance(selectedDocumentId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <p className="py-8 text-center text-sm text-status-unread">
        Failed to load compliance data. Please try again.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary stats */}
      <ComplianceSummaryCards summary={data.summary} />

      {/* Filters + export */}
      <div className="flex items-center justify-between">
        <ComplianceFilters
          selectedDocumentId={selectedDocumentId}
          selectedStatus={selectedStatus}
          onDocumentChange={setSelectedDocumentId}
          onStatusChange={setSelectedStatus}
        />
        <ExportButton documentId={selectedDocumentId} />
      </div>

      {/* Detail table */}
      <ComplianceTable rows={data.rows} statusFilter={selectedStatus} />
    </div>
  );
}
```

---

## Acceptance Criteria

- [ ] `/admin/compliance` page is only accessible to users with `admin` or `manager` role
- [ ] Non-authorized users see a permission denied message (not a redirect)
- [ ] Summary cards display correct counts: Total, Completed, In Progress, Not Started, Overdue
- [ ] Compliance table shows per-user rows with: name, email, document, status badge, progress bar, time spent, scroll %, pages, acknowledged date, deadline
- [ ] Overdue rows (past deadline + not completed) are visually highlighted
- [ ] Document filter narrows table to a single policy
- [ ] Status filter narrows table by `not_started`, `in_progress`, or `completed`
- [ ] Export CSV button triggers a browser download of the compliance report
- [ ] Deadline modal allows HR to set/update a deadline for a document
- [ ] Progress percentage column shows inline mini progress bar + percentage label
- [ ] Table is responsive and horizontally scrollable on mobile

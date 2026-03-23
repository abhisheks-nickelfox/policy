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
        className="border-border bg-surface text-text-primary rounded-[var(--radius-md)] border px-3 py-2 text-sm"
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
        className="border-border bg-surface text-text-primary rounded-[var(--radius-md)] border px-3 py-2 text-sm"
        value={selectedStatus ?? ''}
        onChange={(e) => onStatusChange(e.target.value || undefined)}
      >
        <option value="">All Statuses</option>
        <option value="not_started">Not Started</option>
        <option value="in_progress">In Progress</option>
        <option value="completed">Completed</option>
        <option value="overdue">Overdue</option>
      </select>
    </div>
  );
}

'use client';

import type { ComplianceSummary } from '@/features/policies/queries/complianceQueries';

interface ComplianceSummaryCardsProps {
  summary: ComplianceSummary;
  selectedStatus?: string;
  onStatusClick: (status: string | undefined) => void;
}

const CARDS = [
  {
    key: 'total' as const,
    filterValue: 'all',
    label: 'Total Assignments',
    color: 'text-text-primary',
    activeRing: 'ring-border-strong',
    iconBg: 'bg-surface-alt',
    iconColor: 'text-text-secondary',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <line x1="9" y1="21" x2="9" y2="9" />
      </svg>
    ),
  },
  {
    key: 'completed' as const,
    filterValue: 'completed',
    label: 'Completed',
    color: 'text-status-read',
    activeRing: 'ring-status-read',
    iconBg: 'bg-status-read/10',
    iconColor: 'text-status-read',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
  },
  {
    key: 'in_progress' as const,
    filterValue: 'in_progress',
    label: 'In Progress',
    color: 'text-accent',
    activeRing: 'ring-accent',
    iconBg: 'bg-accent/10',
    iconColor: 'text-accent',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
  {
    key: 'not_started' as const,
    filterValue: 'not_started',
    label: 'Not Started',
    color: 'text-text-secondary',
    activeRing: 'ring-border-strong',
    iconBg: 'bg-surface-alt',
    iconColor: 'text-text-disabled',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    ),
  },
  {
    key: 'overdue' as const,
    filterValue: 'overdue',
    label: 'Overdue',
    color: 'text-status-unread',
    activeRing: 'ring-status-unread',
    iconBg: 'bg-status-unread/10',
    iconColor: 'text-status-unread',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
  },
];

export function ComplianceSummaryCards({
  summary,
  selectedStatus,
  onStatusClick,
}: ComplianceSummaryCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {CARDS.map((card) => {
        const isActive = selectedStatus === card.filterValue;

        return (
          <div
            key={card.key}
            onClick={() => onStatusClick(isActive ? undefined : card.filterValue)}
            className={[
              'bg-surface cursor-pointer rounded-[var(--radius-lg)] border p-4 shadow-sm transition-all duration-150 hover:shadow-md sm:p-6',
              isActive ? `border-transparent ring-2 ${card.activeRing}` : 'border-border',
            ].join(' ')}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-text-secondary text-xs font-medium tracking-wide uppercase">
                  {card.label}
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tabular-nums sm:mt-2 sm:text-3xl ${card.color}`}
                >
                  {summary[card.key]}
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${card.iconBg} ${card.iconColor}`}
              >
                {card.icon}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

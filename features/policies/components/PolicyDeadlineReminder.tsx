'use client';

import type { PolicyFile } from '@/types/policy';

interface PolicyDeadlineReminderProps {
  policies: PolicyFile[];
  onOpenPolicy: (policy: PolicyFile) => void;
}

type DeadlineUrgency = 'overdue' | 'critical' | 'warning' | 'upcoming';

function getUrgency(deadlineAt: string): DeadlineUrgency {
  const diff = new Date(deadlineAt).getTime() - Date.now();
  if (diff < 0) return 'overdue';
  if (diff < 2 * 24 * 60 * 60 * 1000) return 'critical'; // < 2 days
  if (diff < 5 * 24 * 60 * 60 * 1000) return 'warning'; // < 5 days
  return 'upcoming';
}

function formatDeadline(deadlineAt: string): string {
  const diff = new Date(deadlineAt).getTime() - Date.now();
  if (diff < 0) {
    const days = Math.floor(Math.abs(diff) / 86_400_000);
    return days === 0 ? 'Due today (overdue)' : `${days}d overdue`;
  }
  const days = Math.ceil(diff / 86_400_000);
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

const URGENCY_STYLES: Record<
  DeadlineUrgency,
  {
    dot: string;
    badge: string;
    text: string;
  }
> = {
  overdue: {
    dot: 'bg-red-500',
    badge: 'bg-red-50 text-red-600 ring-red-200',
    text: 'text-red-600',
  },
  critical: {
    dot: 'bg-red-400',
    badge: 'bg-red-50 text-red-600 ring-red-200',
    text: 'text-red-500',
  },
  warning: {
    dot: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    text: 'text-amber-600',
  },
  upcoming: {
    dot: 'bg-blue-400',
    badge: 'bg-blue-50 text-blue-600 ring-blue-200',
    text: 'text-blue-500',
  },
};

export function PolicyDeadlineReminder({ policies, onOpenPolicy }: PolicyDeadlineReminderProps) {
  // Only show unacknowledged policies with a deadline
  const urgent = policies
    .filter((p) => !p.acknowledged && p.deadlineAt)
    .map((p) => ({
      policy: p,
      urgency: getUrgency(p.deadlineAt!),
      label: formatDeadline(p.deadlineAt!),
    }))
    .sort((a, b) => {
      const order: DeadlineUrgency[] = ['overdue', 'critical', 'warning', 'upcoming'];
      const diff = order.indexOf(a.urgency) - order.indexOf(b.urgency);
      if (diff !== 0) return diff;
      return new Date(a.policy.deadlineAt!).getTime() - new Date(b.policy.deadlineAt!).getTime();
    });

  if (urgent.length === 0) return null;

  const hasOverdue = urgent.some((u) => u.urgency === 'overdue' || u.urgency === 'critical');

  return (
    <div
      className={[
        'mb-6 overflow-hidden rounded-[var(--radius-lg)] border',
        hasOverdue ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50',
      ].join(' ')}
    >
      {/* Header */}
      <div
        className={`flex items-center gap-2.5 px-4 py-3 ${hasOverdue ? 'border-b border-red-200' : 'border-b border-amber-200'}`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${hasOverdue ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </span>
        <div>
          <p className={`text-sm font-semibold ${hasOverdue ? 'text-red-700' : 'text-amber-700'}`}>
            {hasOverdue ? 'Action required — policies past or near deadline' : 'Upcoming deadlines'}
          </p>
          <p className={`text-xs ${hasOverdue ? 'text-red-500' : 'text-amber-600'}`}>
            {urgent.length} {urgent.length === 1 ? 'policy needs' : 'policies need'} your
            acknowledgement
          </p>
        </div>
      </div>

      {/* Policy rows */}
      <ul className="divide-y divide-red-100">
        {urgent.map(({ policy, urgency, label }) => {
          const s = URGENCY_STYLES[urgency];
          return (
            <li key={policy.id}>
              <button
                onClick={() => onOpenPolicy(policy)}
                className={[
                  'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors',
                  hasOverdue ? 'hover:bg-red-100/60' : 'hover:bg-amber-100/60',
                ].join(' ')}
              >
                {/* Urgency dot */}
                <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} />

                {/* Name */}
                <span className="text-text-primary flex-1 truncate text-sm font-medium">
                  {policy.name}
                </span>

                {/* Deadline badge */}
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${s.badge}`}
                >
                  {label}
                </span>

                {/* Open arrow */}
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`shrink-0 ${s.text}`}
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

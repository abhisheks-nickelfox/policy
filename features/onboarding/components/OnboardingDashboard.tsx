'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';

interface OnboardingRow {
  user_id: string;
  email: string;
  display_name: string;
  role: string;
  onboarded_at: string;
  total_policies: number;
  acknowledged_count: number;
  onboarding_progress: number;
}

interface OnboardingSummary {
  total_new: number;
  fully_onboarded: number;
  in_progress: number;
  not_started: number;
}

interface OnboardingResponse {
  summary: OnboardingSummary;
  rows: OnboardingRow[];
}

type StatusGroup = 'not_started' | 'in_progress' | 'fully_onboarded';

function getStatus(row: OnboardingRow): StatusGroup {
  const p = Number(row.onboarding_progress);
  if (p >= 100) return 'fully_onboarded';
  if (p > 0) return 'in_progress';
  return 'not_started';
}

const STATUS_GROUP_CONFIG: Record<
  StatusGroup,
  {
    label: string;
    badgeVariant: 'read' | 'unread' | 'neutral';
    badgeLabel: string;
    dotColor: string;
    barColor: string;
  }
> = {
  not_started: {
    label: 'Not Started',
    badgeVariant: 'unread',
    badgeLabel: 'Pending',
    dotColor: 'bg-status-unread',
    barColor: 'bg-border',
  },
  in_progress: {
    label: 'In Progress',
    badgeVariant: 'neutral',
    badgeLabel: 'In Progress',
    dotColor: 'bg-accent',
    barColor: 'bg-accent',
  },
  fully_onboarded: {
    label: 'Fully Onboarded',
    badgeVariant: 'read',
    badgeLabel: 'Onboarded',
    dotColor: 'bg-status-read',
    barColor: 'bg-status-read',
  },
};

const GROUP_ORDER: StatusGroup[] = ['not_started', 'in_progress', 'fully_onboarded'];

async function fetchOnboarding(): Promise<OnboardingResponse> {
  const res = await fetch('/api/admin/onboarding');
  if (!res.ok) throw new Error('Failed to fetch onboarding data');
  return res.json();
}

function MiniBar({ progress, barColor }: { progress: number; barColor: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="bg-border h-1.5 w-20 overflow-hidden rounded-full">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>
      <span className="text-text-secondary min-w-[2rem] text-right text-xs font-semibold tabular-nums">
        {progress}%
      </span>
    </div>
  );
}

export function OnboardingDashboard() {
  const [selectedFilter, setSelectedFilter] = useState<string | undefined>();
  const [collapsedGroups, setCollapsedGroups] = useState<Set<StatusGroup>>(
    new Set(['fully_onboarded'])
  );

  const { data, isLoading, error } = useQuery({
    queryKey: ['onboarding'],
    queryFn: fetchOnboarding,
  });

  function toggleGroup(group: StatusGroup) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      next.has(group) ? next.delete(group) : next.add(group);
      return next;
    });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <p className="text-status-error py-8 text-center text-sm">
        Failed to load onboarding data. Please try again.
      </p>
    );
  }

  const { summary, rows } = data;

  const filteredRows =
    !selectedFilter || selectedFilter === 'all'
      ? rows
      : selectedFilter === 'onboarded'
        ? rows.filter((r) => Number(r.onboarding_progress) >= 100)
        : selectedFilter === 'in_progress'
          ? rows.filter((r) => {
              const p = Number(r.onboarding_progress);
              return p > 0 && p < 100;
            })
          : rows.filter((r) => Number(r.onboarding_progress) === 0);

  // Group into status sections
  const grouped: Record<StatusGroup, OnboardingRow[]> = {
    not_started: [],
    in_progress: [],
    fully_onboarded: [],
  };
  for (const row of filteredRows) {
    grouped[getStatus(row)].push(row);
  }

  const hasAny = filteredRows.length > 0;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'New Employees',
            filterValue: 'all',
            value: summary.total_new,
            color: 'text-text-primary',
            activeRing: 'ring-border-strong',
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
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            ),
          },
          {
            label: 'Fully Onboarded',
            filterValue: 'onboarded',
            value: summary.fully_onboarded,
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
            label: 'In Progress',
            filterValue: 'in_progress',
            value: summary.in_progress,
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
            label: 'Not Started',
            filterValue: 'not_started',
            value: summary.not_started,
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
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ),
          },
        ].map((card) => {
          const isActive = selectedFilter === card.filterValue;
          return (
            <div
              key={card.label}
              onClick={() => setSelectedFilter(isActive ? undefined : card.filterValue)}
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
                    {card.value}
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

      {/* Employee List — grouped by status */}
      {!hasAny ? (
        <EmptyState
          title="No new employees"
          description="Employees who join in the last 14 days will appear here."
        />
      ) : (
        <div className="space-y-4">
          {GROUP_ORDER.map((statusKey) => {
            const groupRows = grouped[statusKey];
            if (groupRows.length === 0) return null;
            const cfg = STATUS_GROUP_CONFIG[statusKey];
            const isCollapsed = collapsedGroups.has(statusKey);

            return (
              <div
                key={statusKey}
                className="border-border overflow-hidden rounded-[var(--radius-lg)] border"
              >
                {/* Section header — click to collapse */}
                <button
                  onClick={() => toggleGroup(statusKey)}
                  className="bg-surface-alt hover:bg-surface-alt/80 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors"
                >
                  <span className={`h-2 w-2 rounded-full ${cfg.dotColor}`} />
                  <span className="text-text-primary flex-1 text-sm font-semibold">
                    {cfg.label}
                  </span>
                  <span className="bg-surface text-text-secondary ring-border rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1">
                    {groupRows.length}
                  </span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`text-text-disabled shrink-0 transition-transform duration-200 ${isCollapsed ? '' : 'rotate-180'}`}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {!isCollapsed && (
                  <>
                    {/* Mobile cards */}
                    <div className="divide-border divide-y sm:hidden">
                      {groupRows.map((row) => {
                        const progress = Number(row.onboarding_progress);
                        return (
                          <div key={row.user_id} className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="bg-accent-light text-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                                {row.display_name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-text-primary truncate text-sm font-medium">
                                  {row.display_name}
                                </p>
                                <p className="text-text-secondary truncate text-xs">{row.email}</p>
                              </div>
                              <Badge variant={cfg.badgeVariant} label={cfg.badgeLabel} />
                            </div>
                            <div className="mt-3">
                              <MiniBar progress={progress} barColor={cfg.barColor} />
                            </div>
                            <div className="text-text-secondary mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                              <span className="capitalize">{row.role}</span>
                              <span>Joined {new Date(row.onboarded_at).toLocaleDateString()}</span>
                              <span>
                                {row.acknowledged_count}/{row.total_policies} policies
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-surface text-text-secondary text-xs tracking-wide uppercase">
                          <tr>
                            <th className="px-4 py-2.5">Employee</th>
                            <th className="px-4 py-2.5">Role</th>
                            <th className="px-4 py-2.5">Joined</th>
                            <th className="px-4 py-2.5 text-right">Progress</th>
                            <th className="px-4 py-2.5 text-right">Policies</th>
                            <th className="px-4 py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-border divide-y">
                          {groupRows.map((row) => {
                            const progress = Number(row.onboarding_progress);
                            return (
                              <tr
                                key={row.user_id}
                                className="hover:bg-surface-alt/40 transition-colors"
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="bg-accent-light text-accent flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold">
                                      {row.display_name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <p className="text-text-primary font-medium">
                                        {row.display_name}
                                      </p>
                                      <p className="text-text-secondary text-xs">{row.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="text-text-secondary px-4 py-3 capitalize">
                                  {row.role}
                                </td>
                                <td className="text-text-secondary px-4 py-3">
                                  {new Date(row.onboarded_at).toLocaleDateString()}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="flex justify-end">
                                    <MiniBar progress={progress} barColor={cfg.barColor} />
                                  </div>
                                </td>
                                <td className="text-text-secondary px-4 py-3 text-right tabular-nums">
                                  {row.acknowledged_count}/{row.total_policies}
                                </td>
                                <td className="px-4 py-3">
                                  <Badge variant={cfg.badgeVariant} label={cfg.badgeLabel} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

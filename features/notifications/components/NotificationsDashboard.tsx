'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';

interface NotificationRow {
  id: string;
  user_id: string;
  document_id: string | null;
  type: 'reminder' | 'new_policy' | 'onboarding' | 'escalation';
  subject: string;
  sent_at: string;
  user_email: string;
  user_name: string;
  document_name: string | null;
}

interface NotificationSummary {
  total: number;
  reminders: number;
  escalations: number;
  new_policy_alerts: number;
  onboarding: number;
}

interface NotificationResponse {
  summary: NotificationSummary;
  rows: NotificationRow[];
}

interface UserNotificationGroup {
  user_id: string;
  user_name: string;
  user_email: string;
  notifications: NotificationRow[];
  typeCounts: Partial<Record<NotificationRow['type'], number>>;
  lastSentAt: string;
  hasEscalation: boolean;
}

const TYPE_CONFIG: Record<string, { variant: 'read' | 'unread' | 'neutral'; label: string }> = {
  reminder: { variant: 'unread', label: 'Reminder' },
  escalation: { variant: 'unread', label: 'Escalation' },
  new_policy: { variant: 'neutral', label: 'New Policy' },
  onboarding: { variant: 'read', label: 'Onboarding' },
};

function groupByUser(rows: NotificationRow[]): UserNotificationGroup[] {
  const map = new Map<string, NotificationRow[]>();
  for (const row of rows) {
    const list = map.get(row.user_id) ?? [];
    list.push(row);
    map.set(row.user_id, list);
  }
  return Array.from(map.values()).map((notifications) => {
    const sorted = [...notifications].sort(
      (a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime()
    );
    const typeCounts: Partial<Record<NotificationRow['type'], number>> = {};
    for (const n of notifications) {
      typeCounts[n.type] = (typeCounts[n.type] ?? 0) + 1;
    }
    const first = sorted[0];
    return {
      user_id: first.user_id,
      user_name: first.user_name,
      user_email: first.user_email,
      notifications: sorted,
      typeCounts,
      lastSentAt: first.sent_at,
      hasEscalation: notifications.some((n) => n.type === 'escalation'),
    };
  });
}

async function fetchNotifications(type?: string): Promise<NotificationResponse> {
  const url = type ? `/api/admin/notifications?type=${type}` : '/api/admin/notifications';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch notifications');
  return res.json();
}

async function sendReminders(): Promise<{ sent: number; total_pending: number }> {
  const res = await fetch('/api/admin/notifications/send', { method: 'POST' });
  if (!res.ok) throw new Error('Failed to send reminders');
  return res.json();
}

export function NotificationsDashboard() {
  const [typeFilter, setTypeFilter] = useState<string | undefined>();
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications', typeFilter],
    queryFn: () => fetchNotifications(typeFilter),
  });

  const sendMutation = useMutation({
    mutationFn: sendReminders,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  function toggle(userId: string) {
    setExpandedUsers((prev) => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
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
        Failed to load notifications. Please try again.
      </p>
    );
  }

  const { summary, rows } = data;
  const groups = groupByUser(rows);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total Sent',
            filterValue: 'all',
            value: summary.total,
            color: 'text-text-primary',
            activeRing: 'ring-border-strong',
            iconBg: 'bg-surface-alt',
            iconColor: 'text-text-secondary',
          },
          {
            label: 'Reminders',
            filterValue: 'reminder',
            value: summary.reminders,
            color: 'text-status-unread',
            activeRing: 'ring-status-unread',
            iconBg: 'bg-status-unread/10',
            iconColor: 'text-status-unread',
          },
          {
            label: 'Escalations',
            filterValue: 'escalation',
            value: summary.escalations,
            color: 'text-status-error',
            activeRing: 'ring-status-error',
            iconBg: 'bg-status-error/10',
            iconColor: 'text-status-error',
          },
          {
            label: 'New Policy Alerts',
            filterValue: 'new_policy',
            value: summary.new_policy_alerts,
            color: 'text-accent',
            activeRing: 'ring-accent',
            iconBg: 'bg-accent/10',
            iconColor: 'text-accent',
          },
        ].map((card) => {
          const isActive =
            card.filterValue === 'all' ? typeFilter === undefined : typeFilter === card.filterValue;
          return (
            <div
              key={card.label}
              onClick={() =>
                setTypeFilter(
                  isActive ? undefined : card.filterValue === 'all' ? undefined : card.filterValue
                )
              }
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
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Actions + Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          className="border-border bg-surface text-text-primary rounded-[var(--radius-md)] border px-3 py-2 text-sm"
          value={typeFilter ?? ''}
          onChange={(e) => setTypeFilter(e.target.value || undefined)}
        >
          <option value="">All Types</option>
          <option value="reminder">Reminders</option>
          <option value="escalation">Escalations</option>
          <option value="new_policy">New Policy</option>
          <option value="onboarding">Onboarding</option>
        </select>

        <Button
          variant="primary"
          size="sm"
          onClick={() => sendMutation.mutate()}
          isLoading={sendMutation.isPending}
          disabled={sendMutation.isPending}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
          Send Reminders Now
        </Button>
      </div>

      {sendMutation.isSuccess && (
        <div className="border-status-read/20 bg-status-read/5 text-status-read rounded-[var(--radius-md)] border px-4 py-3 text-sm">
          Sent {sendMutation.data.sent} reminders ({sendMutation.data.total_pending} pending
          assignments total)
        </div>
      )}

      {/* Notification Log — grouped by employee */}
      {groups.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Notification history will appear here after reminders are sent."
        />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 sm:hidden">
            {groups.map((group) => {
              const expanded = expandedUsers.has(group.user_id);
              return (
                <div
                  key={group.user_id}
                  className={[
                    'bg-surface overflow-hidden rounded-[var(--radius-md)] border',
                    group.hasEscalation ? 'border-status-unread/30' : 'border-border',
                  ].join(' ')}
                >
                  {/* Employee header */}
                  <button
                    onClick={() => toggle(group.user_id)}
                    className="flex w-full items-center gap-3 p-4 text-left"
                  >
                    <div className="bg-accent-light text-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                      {group.user_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-text-primary truncate text-sm font-medium">
                        {group.user_name}
                      </p>
                      <p className="text-text-secondary truncate text-xs">{group.user_email}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-text-primary text-xs font-semibold tabular-nums">
                        {group.notifications.length} sent
                      </span>
                      <span className="text-text-secondary text-[11px]">
                        {new Date(group.lastSentAt).toLocaleDateString()}
                      </span>
                    </div>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`text-text-disabled shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {/* Type pills */}
                  <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                    {(Object.entries(group.typeCounts) as [NotificationRow['type'], number][]).map(
                      ([type, count]) => {
                        const cfg = TYPE_CONFIG[type];
                        return (
                          <span
                            key={type}
                            className="bg-surface-alt text-text-secondary ring-border inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1"
                          >
                            {cfg?.label ?? type}{' '}
                            <span className="font-bold tabular-nums">{count}</span>
                          </span>
                        );
                      }
                    )}
                  </div>

                  {/* Expanded notifications */}
                  {expanded && (
                    <div className="border-border divide-border/60 divide-y border-t">
                      {group.notifications.map((n) => {
                        const cfg = TYPE_CONFIG[n.type] ?? {
                          variant: 'neutral' as const,
                          label: n.type,
                        };
                        return (
                          <div key={n.id} className="px-4 py-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-text-primary line-clamp-2 text-xs font-medium">
                                {n.subject}
                              </p>
                              <Badge variant={cfg.variant} label={cfg.label} />
                            </div>
                            <div className="text-text-secondary mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                              {n.document_name && <span>{n.document_name}</span>}
                              <span>{new Date(n.sent_at).toLocaleString()}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="border-border hidden overflow-x-auto rounded-[var(--radius-md)] border sm:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-alt text-text-secondary text-xs tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Notifications Sent</th>
                  <th className="px-4 py-3">Types</th>
                  <th className="px-4 py-3">Last Sent</th>
                  <th className="text-text-disabled px-4 py-3 text-xs font-normal tracking-normal normal-case">
                    Click row to expand
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {groups.map((group) => {
                  const expanded = expandedUsers.has(group.user_id);
                  return (
                    <React.Fragment key={group.user_id}>
                      {/* Employee summary row */}
                      <tr
                        onClick={() => toggle(group.user_id)}
                        className={[
                          'hover:bg-surface-alt/60 cursor-pointer transition-colors',
                          group.hasEscalation ? 'bg-status-unread/5' : '',
                        ].join(' ')}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className={`text-text-disabled shrink-0 transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
                            >
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                            <div className="bg-accent-light text-accent flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold">
                              {group.user_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-text-primary font-medium">{group.user_name}</p>
                              <p className="text-text-secondary text-xs">{group.user_email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-surface-alt text-text-primary ring-border rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1">
                            {group.notifications.length}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              Object.entries(group.typeCounts) as [
                                NotificationRow['type'],
                                number,
                              ][]
                            ).map(([type, count]) => {
                              const cfg = TYPE_CONFIG[type];
                              return (
                                <span
                                  key={type}
                                  className="bg-surface-alt text-text-secondary ring-border inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1"
                                >
                                  {cfg?.label ?? type} <span className="font-bold">{count}</span>
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="text-text-secondary px-4 py-3 text-xs whitespace-nowrap">
                          {new Date(group.lastSentAt).toLocaleString()}
                        </td>
                        <td className="text-text-disabled px-4 py-3 text-xs">
                          {expanded ? '' : 'Click to expand'}
                        </td>
                      </tr>

                      {/* Expanded notification rows */}
                      {expanded &&
                        group.notifications.map((n) => {
                          const cfg = TYPE_CONFIG[n.type] ?? {
                            variant: 'neutral' as const,
                            label: n.type,
                          };
                          return (
                            <tr
                              key={n.id}
                              className="border-border/60 bg-surface-alt/40 border-t border-dashed"
                            >
                              <td
                                className="text-text-secondary py-2.5 pr-4 pl-12 text-xs"
                                colSpan={2}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-text-disabled">↳</span>
                                  <span className="text-text-primary line-clamp-1">
                                    {n.subject}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <Badge variant={cfg.variant} label={cfg.label} />
                              </td>
                              <td className="text-text-secondary px-4 py-2.5 text-xs whitespace-nowrap">
                                {new Date(n.sent_at).toLocaleString()}
                              </td>
                              <td className="text-text-secondary px-4 py-2.5 text-xs">
                                {n.document_name ?? '—'}
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

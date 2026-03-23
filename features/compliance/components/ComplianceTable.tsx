'use client';

import React, { useState } from 'react';
import { StatusBadge } from './StatusBadge';
import type { ComplianceRow } from '@/features/policies/queries/complianceQueries';

interface ComplianceTableProps {
  rows: ComplianceRow[];
  statusFilter?: string;
}

type CompletionStatus = 'not_started' | 'in_progress' | 'completed';

interface EmployeeGroup {
  user_id: string;
  display_name: string;
  email: string;
  policies: ComplianceRow[];
  completedCount: number;
  total: number;
  overallStatus: CompletionStatus;
  hasOverdue: boolean;
  overallProgress: number;
}

function isOverdue(row: ComplianceRow): boolean {
  return (
    row.completion_status !== 'completed' &&
    !!row.deadline_at &&
    new Date(row.deadline_at) < new Date()
  );
}

function worstStatus(policies: ComplianceRow[]): CompletionStatus {
  if (policies.some((p) => p.completion_status === 'not_started')) return 'not_started';
  if (policies.some((p) => p.completion_status === 'in_progress')) return 'in_progress';
  return 'completed';
}

function groupByEmployee(rows: ComplianceRow[]): EmployeeGroup[] {
  const map = new Map<string, ComplianceRow[]>();
  for (const row of rows) {
    const list = map.get(row.user_id) ?? [];
    list.push(row);
    map.set(row.user_id, list);
  }
  return Array.from(map.values()).map((policies) => {
    const first = policies[0];
    const completedCount = policies.filter((p) => p.completion_status === 'completed').length;
    const overdueRows = policies.filter(isOverdue);
    const overallProgress = Math.round(
      policies.reduce((sum, p) => {
        const pct = p.completion_status === 'completed' ? 100 : p.progress_percentage;
        return sum + pct;
      }, 0) / policies.length
    );
    return {
      user_id: first.user_id,
      display_name: first.display_name,
      email: first.email,
      policies,
      completedCount,
      total: policies.length,
      overallStatus: worstStatus(policies),
      hasOverdue: overdueRows.length > 0,
      overallProgress,
    };
  });
}

function MiniBar({ pct, status }: { pct: number; status: CompletionStatus }) {
  const color = status === 'completed' ? 'bg-status-read' : pct > 0 ? 'bg-accent' : 'bg-border';
  return (
    <div className="flex items-center gap-2">
      <div className="bg-border h-1.5 w-20 overflow-hidden rounded-full">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      <span
        className={`min-w-[2.5rem] text-right text-xs font-semibold tabular-nums ${
          status === 'completed' ? 'text-status-read' : 'text-text-secondary'
        }`}
      >
        {pct}%
      </span>
    </div>
  );
}

function PolicyDetailRows({ policies }: { policies: ComplianceRow[] }) {
  return (
    <>
      {policies.map((row) => {
        const overdue = isOverdue(row);
        const pct =
          row.completion_status === 'completed' ? 100 : Math.min(row.progress_percentage, 100);
        return (
          <tr
            key={`${row.user_id}-${row.document_id}`}
            className={`border-border/60 border-t border-dashed ${overdue ? 'bg-status-unread/5' : 'bg-surface-alt/40'}`}
          >
            {/* indent + policy name */}
            <td className="text-text-primary py-2.5 pr-4 pl-12 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-text-disabled">↳</span>
                <span className="max-w-[180px] truncate">{row.document_name}</span>
              </div>
            </td>
            <td className="px-4 py-2.5">
              <StatusBadge status={row.completion_status} />
            </td>
            <td className="px-4 py-2.5 text-right">
              <MiniBar pct={pct} status={row.completion_status} />
            </td>
            <td className="text-text-secondary px-4 py-2.5 text-right text-xs tabular-nums">
              {row.duration_seconds
                ? `${Math.floor(row.duration_seconds / 60)}m ${row.duration_seconds % 60}s`
                : '—'}
            </td>
            <td className="text-text-secondary px-4 py-2.5 text-right text-xs tabular-nums">
              {row.acknowledged_at ? new Date(row.acknowledged_at).toLocaleDateString() : '—'}
            </td>
            <td className="px-4 py-2.5 text-xs">
              {row.deadline_at ? (
                <span
                  className={overdue ? 'text-status-unread font-medium' : 'text-text-secondary'}
                >
                  {new Date(row.deadline_at).toLocaleDateString()}
                  {overdue && ' (overdue)'}
                </span>
              ) : (
                <span className="text-text-disabled">—</span>
              )}
            </td>
          </tr>
        );
      })}
    </>
  );
}

export function ComplianceTable({ rows, statusFilter }: ComplianceTableProps) {
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());

  function toggle(userId: string) {
    setExpandedUsers((prev) => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  }

  // Filter rows first, then group
  const filtered =
    !statusFilter || statusFilter === 'all'
      ? rows
      : statusFilter === 'overdue'
        ? rows.filter(isOverdue)
        : rows.filter((r) => r.completion_status === statusFilter);

  const groups = groupByEmployee(filtered);

  if (groups.length === 0) {
    return (
      <p className="text-text-secondary py-8 text-center text-sm">No matching records found.</p>
    );
  }

  return (
    <>
      {/* Mobile card layout */}
      <div className="space-y-3 sm:hidden">
        {groups.map((group) => {
          const expanded = expandedUsers.has(group.user_id);
          return (
            <div
              key={group.user_id}
              className={[
                'bg-surface overflow-hidden rounded-[var(--radius-md)] border',
                group.hasOverdue ? 'border-status-unread/30' : 'border-border',
              ].join(' ')}
            >
              {/* Employee header — tap to expand */}
              <button
                onClick={() => toggle(group.user_id)}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                {/* Avatar initial */}
                <div className="bg-accent-light text-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                  {group.display_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-text-primary truncate text-sm font-medium">
                    {group.display_name}
                  </p>
                  <p className="text-text-secondary truncate text-xs">{group.email}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-text-primary text-xs font-semibold tabular-nums">
                    {group.completedCount}/{group.total}
                  </span>
                  <StatusBadge status={group.overallStatus} />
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

              {/* Progress bar row */}
              <div className="px-4 pb-3">
                <div className="flex items-center gap-2">
                  <div className="bg-border h-1.5 flex-1 overflow-hidden rounded-full">
                    <div
                      className={`h-full rounded-full ${group.overallStatus === 'completed' ? 'bg-status-read' : group.overallProgress > 0 ? 'bg-accent' : ''}`}
                      style={{ width: `${group.overallProgress}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-semibold tabular-nums ${group.overallStatus === 'completed' ? 'text-status-read' : 'text-text-secondary'}`}
                  >
                    {group.overallProgress}%
                  </span>
                </div>
              </div>

              {/* Expanded policy list */}
              {expanded && (
                <div className="border-border divide-border/60 divide-y border-t">
                  {group.policies.map((p) => {
                    const overdue = isOverdue(p);
                    const pct =
                      p.completion_status === 'completed'
                        ? 100
                        : Math.min(p.progress_percentage, 100);
                    return (
                      <div
                        key={p.document_id}
                        className={`px-4 py-3 ${overdue ? 'bg-status-unread/5' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-text-primary text-xs font-medium">{p.document_name}</p>
                          <StatusBadge status={p.completion_status} />
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="bg-border h-1.5 flex-1 overflow-hidden rounded-full">
                            <div
                              className={`h-full rounded-full ${p.completion_status === 'completed' ? 'bg-status-read' : pct > 0 ? 'bg-accent' : ''}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-text-secondary text-xs tabular-nums">{pct}%</span>
                        </div>
                        <div className="text-text-secondary mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                          {p.acknowledged_at && (
                            <span className="text-status-read">
                              Ack {new Date(p.acknowledged_at).toLocaleDateString()}
                            </span>
                          )}
                          {p.deadline_at && (
                            <span className={overdue ? 'text-status-unread font-medium' : ''}>
                              Due {new Date(p.deadline_at).toLocaleDateString()}
                              {overdue && ' (overdue)'}
                            </span>
                          )}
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
              <th className="px-4 py-3">Overall Status</th>
              <th className="px-4 py-3 text-right">Progress</th>
              <th className="px-4 py-3 text-right">Time Spent</th>
              <th className="px-4 py-3 text-right">Acknowledged</th>
              <th className="px-4 py-3">Deadline</th>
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
                      group.hasOverdue ? 'bg-status-unread/5' : '',
                    ].join(' ')}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {/* expand chevron */}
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
                        {/* Avatar */}
                        <div className="bg-accent-light text-accent flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold">
                          {group.display_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-text-primary font-medium">{group.display_name}</p>
                          <p className="text-text-secondary text-xs">{group.email}</p>
                        </div>
                        {/* Policy count pill */}
                        <span className="bg-surface-alt text-text-secondary ring-border ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1">
                          {group.completedCount}/{group.total} policies
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={group.overallStatus} />
                        {group.hasOverdue && (
                          <span className="bg-status-unread/10 text-status-unread rounded-full px-2 py-0.5 text-[10px] font-semibold">
                            overdue
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <MiniBar pct={group.overallProgress} status={group.overallStatus} />
                    </td>
                    {/* Time: sum of all policy durations */}
                    <td className="text-text-secondary px-4 py-3 text-right text-xs tabular-nums">
                      {(() => {
                        const total = group.policies.reduce(
                          (s, p) => s + (p.duration_seconds ?? 0),
                          0
                        );
                        return total > 0 ? `${Math.floor(total / 60)}m ${total % 60}s` : '—';
                      })()}
                    </td>
                    {/* Acknowledged: count */}
                    <td className="text-text-secondary px-4 py-3 text-right text-xs tabular-nums">
                      {group.completedCount > 0 ? `${group.completedCount} of ${group.total}` : '—'}
                    </td>
                    <td className="text-text-disabled px-4 py-3 text-xs">
                      {expanded ? '' : 'Click to expand'}
                    </td>
                  </tr>

                  {/* Expanded per-policy rows */}
                  {expanded && <PolicyDetailRows policies={group.policies} />}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePolicies } from '../hooks/usePolicies';
import { usePolicyStore } from '../store/policyStore';
import { PolicyCard } from './PolicyCard';
import { PolicyProgressSummary } from './PolicyProgressSummary';
import { PolicyDeadlineReminder } from './PolicyDeadlineReminder';
import { PolicySearchBar } from './PolicySearchBar';
import { PolicySortBar } from './PolicySortBar';
import type { SortOption } from './PolicySortBar';
import { PolicyViewer } from './PolicyViewer';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import type { PolicyFile } from '@/types/policy';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function PolicyList() {
  const { data: policies, isLoading, error } = usePolicies();
  const { openViewer } = usePolicyStore();
  const searchParams = useSearchParams();
  const filterParam = searchParams.get('filter');
  const isNewFilter = filterParam === 'new';
  const isRemindersFilter = filterParam === 'reminders';
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('newest');

  function handleCardClick(policy: PolicyFile) {
    openViewer(policy.id, policy.name);
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24">
        <LoadingSpinner size="lg" />
        <p className="text-text-secondary text-sm">Loading your policies…</p>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Failed to load policies"
        description="There was a problem fetching documents. Please refresh the page."
      />
    );
  }

  if (!policies || policies.length === 0) {
    return (
      <EmptyState
        title="No policies found"
        description="No policy documents have been added to the shared folder yet."
      />
    );
  }

  /* ── New-policies filter view ─────────────────────────── */
  // eslint-disable-next-line react-hooks/purity
  const nowTs = Date.now();

  if (isNewFilter) {
    const cutoff = nowTs - SEVEN_DAYS_MS;
    const newPolicies = policies.filter((p) => new Date(p.lastModified).getTime() > cutoff);
    return (
      <>
        {newPolicies.length === 0 ? (
          <div className="border-border bg-surface-alt/50 rounded-[var(--radius-lg)] border py-16 text-center">
            <div className="bg-surface-alt text-text-disabled mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </div>
            <p className="text-text-primary text-sm font-medium">No new policies</p>
            <p className="text-text-secondary mt-1 text-xs">
              Nothing has been added or updated in the last 7 days.
            </p>
          </div>
        ) : (
          <section>
            <SectionHeader
              icon={
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              }
              iconColor="text-accent"
              title="Added or updated in the last 7 days"
              count={newPolicies.length}
              countColor="bg-accent/10 text-accent"
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {newPolicies.map((policy) => (
                <PolicyCard key={policy.id} policy={policy} onClick={handleCardClick} />
              ))}
            </div>
          </section>
        )}
        <PolicyViewer />
      </>
    );
  }

  /* ── Reminders filter view ────────────────────────────── */
  if (isRemindersFilter) {
    // True overall counts — from ALL policies, not just deadline ones
    const totalAcknowledged = policies.filter((p) => p.acknowledged).length;
    const totalPending = policies.length - totalAcknowledged;

    const withDeadline = policies
      .filter((p) => p.deadlineAt)
      .sort((a, b) => new Date(a.deadlineAt!).getTime() - new Date(b.deadlineAt!).getTime());

    const overdue = withDeadline.filter(
      (p) => !p.acknowledged && new Date(p.deadlineAt!).getTime() < nowTs
    );
    const upcoming = withDeadline.filter(
      (p) => !p.acknowledged && new Date(p.deadlineAt!).getTime() >= nowTs
    );

    const nothingUrgent = overdue.length === 0 && upcoming.length === 0;

    return (
      <>
        {/* Overall progress summary — always shows accurate totals */}
        <div className="border-border bg-surface-alt/60 mb-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border px-4 py-3">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-text-secondary shrink-0"
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span className="text-text-secondary text-xs">Overall progress:</span>
          <span className="bg-status-read/10 text-status-read inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold">
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {totalAcknowledged} acknowledged
          </span>
          {totalPending > 0 && (
            <span className="bg-status-unread/10 text-status-unread inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold">
              {totalPending} pending
            </span>
          )}
          <span className="text-text-disabled text-xs">
            out of {policies.length} total policies
          </span>
        </div>

        {nothingUrgent && withDeadline.length === 0 ? (
          <div className="border-border bg-surface-alt/50 rounded-[var(--radius-lg)] border py-16 text-center">
            <div className="bg-surface-alt text-text-disabled mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <p className="text-text-primary text-sm font-medium">No reminders</p>
            <p className="text-text-secondary mt-1 text-xs">
              No policies have a deadline set right now.
            </p>
          </div>
        ) : nothingUrgent ? (
          <div className="border-status-read/25 bg-status-read/5 rounded-[var(--radius-lg)] border py-12 text-center">
            <div className="bg-status-read mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full text-white">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="text-status-read text-sm font-semibold">
              All deadline policies acknowledged!
            </p>
            <p className="text-text-secondary mt-1 text-xs">
              No overdue or upcoming deadlines to action.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {overdue.length > 0 && (
              <section>
                <SectionHeader
                  icon={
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
                  }
                  iconColor="text-red-500"
                  title="Overdue"
                  count={overdue.length}
                  countColor="bg-red-50 text-red-600"
                  subtitle="Past their deadline — acknowledge immediately."
                />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {overdue.map((p) => (
                    <PolicyCard key={p.id} policy={p} onClick={handleCardClick} />
                  ))}
                </div>
              </section>
            )}

            {upcoming.length > 0 && (
              <section>
                <SectionHeader
                  icon={
                    <svg
                      width="15"
                      height="15"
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
                  }
                  iconColor="text-amber-500"
                  title="Upcoming deadlines"
                  count={upcoming.length}
                  countColor="bg-amber-50 text-amber-600"
                  subtitle="Acknowledge before the due date."
                />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {upcoming.map((p) => (
                    <PolicyCard key={p.id} policy={p} onClick={handleCardClick} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <PolicyViewer />
      </>
    );
  }

  /* ── Default view ─────────────────────────────────────── */
  const query = search.trim().toLowerCase();
  const baseFiltered = query
    ? policies.filter((p) => p.name.toLowerCase().includes(query))
    : policies;

  const filtered = [...baseFiltered].sort((a, b) => {
    switch (sort) {
      case 'newest':
        return new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime();
      case 'oldest':
        return new Date(a.lastModified).getTime() - new Date(b.lastModified).getTime();
      case 'name-asc':
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      case 'name-desc':
        return b.name.toLowerCase().localeCompare(a.name.toLowerCase());
      case 'pending':
        if (!a.acknowledged && b.acknowledged) return -1;
        if (a.acknowledged && !b.acknowledged) return 1;
        return new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime();
      case 'deadline': {
        const aHas = !!a.deadlineAt;
        const bHas = !!b.deadlineAt;
        if (aHas && !bHas) return -1;
        if (!aHas && bHas) return 1;
        if (aHas && bHas) {
          return new Date(a.deadlineAt!).getTime() - new Date(b.deadlineAt!).getTime();
        }
        return 0;
      }
      default:
        return 0;
    }
  });

  const unread = filtered.filter((p) => !p.acknowledged);
  const read = filtered.filter((p) => p.acknowledged);

  return (
    <>
      <PolicyProgressSummary
        total={policies.length}
        acknowledged={policies.filter((p) => p.acknowledged).length}
      />

      <PolicyDeadlineReminder policies={policies} onOpenPolicy={handleCardClick} />

      <div className="mb-6 flex items-center gap-3">
        <PolicySearchBar
          value={search}
          onChange={setSearch}
          total={policies.length}
          filtered={filtered.length}
        />
        <PolicySortBar value={sort} onChange={setSort} />
      </div>

      {query && filtered.length === 0 && (
        <div className="border-border bg-surface-alt/50 rounded-[var(--radius-lg)] border py-14 text-center">
          <p className="text-text-primary text-sm font-medium">
            No policies match &ldquo;{search}&rdquo;
          </p>
          <p className="text-text-secondary mt-1 text-xs">Try a different search term.</p>
        </div>
      )}

      {!query && unread.length === 0 && read.length > 0 && <AllCaughtUpBanner />}

      <div className="space-y-10">
        {unread.length > 0 && (
          <section>
            <SectionHeader
              icon={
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
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              }
              iconColor="text-status-unread"
              title="Requires your attention"
              count={unread.length}
              countColor="bg-status-unread/10 text-status-unread"
              subtitle="Read each document fully before you can acknowledge it."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {unread.map((policy) => (
                <PolicyCard key={policy.id} policy={policy} onClick={handleCardClick} />
              ))}
            </div>
          </section>
        )}

        {read.length > 0 && (
          <section>
            <SectionHeader
              icon={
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
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
              iconColor="text-status-read"
              title="Completed"
              count={read.length}
              countColor="bg-status-read/10 text-status-read"
              subtitle="You've acknowledged these documents."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {read.map((policy) => (
                <PolicyCard key={policy.id} policy={policy} onClick={handleCardClick} />
              ))}
            </div>
          </section>
        )}
      </div>

      <PolicyViewer />
    </>
  );
}

/* ── Sub-components ───────────────────────────────────────── */

interface SectionHeaderProps {
  icon: React.ReactNode;
  iconColor: string;
  title: string;
  count: number;
  countColor: string;
  subtitle?: string;
}

function SectionHeader({
  icon,
  iconColor,
  title,
  count,
  countColor,
  subtitle,
}: SectionHeaderProps) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        <span className={iconColor}>{icon}</span>
        <h2 className="text-text-primary text-sm font-semibold">{title}</h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${countColor}`}>
          {count}
        </span>
      </div>
      {subtitle && <p className="text-text-secondary mt-0.5 pl-5 text-xs">{subtitle}</p>}
    </div>
  );
}

function AllCaughtUpBanner() {
  return (
    <div className="border-status-read/25 from-status-read/10 to-status-read/5 mb-8 flex items-center gap-4 rounded-[var(--radius-lg)] border bg-gradient-to-r px-5 py-4">
      <div className="bg-status-read flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
      <div>
        <p className="text-status-read text-sm font-semibold">You&apos;re all caught up!</p>
        <p className="text-text-secondary text-xs">
          Every policy has been acknowledged. Check back later for updates.
        </p>
      </div>
    </div>
  );
}

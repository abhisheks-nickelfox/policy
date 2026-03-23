'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { usePolicies } from '@/features/policies/hooks/usePolicies';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

/* ── Reminder helpers ──────────────────────────────────── */
function getReminderUrgencyLabel(deadlineAt: string): { label: string; dot: string; text: string } {
  const diff = new Date(deadlineAt).getTime() - Date.now();
  if (diff < 0) return { label: 'Overdue', dot: 'bg-red-500', text: 'text-red-500' };
  const days = Math.ceil(diff / 86_400_000);
  if (days <= 2) return { label: `${days}d left`, dot: 'bg-red-400', text: 'text-red-400' };
  if (days <= 7) return { label: `${days}d left`, dot: 'bg-amber-400', text: 'text-amber-500' };
  return { label: `${days}d left`, dot: 'bg-blue-400', text: 'text-blue-400' };
}

function RemindersBadge() {
  const { data: policies } = usePolicies();
  if (!policies) return null;
  const count = policies.filter((p) => !p.acknowledged && p.deadlineAt).length;
  if (count === 0) return null;
  return (
    <span className="ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white tabular-nums">
      {count}
    </span>
  );
}

function RemindersDot() {
  const { data: policies } = usePolicies();
  const now = Date.now(); // eslint-disable-line react-hooks/purity
  if (!policies) return null;
  const hasUrgent = policies.some(
    (p) =>
      !p.acknowledged && p.deadlineAt && new Date(p.deadlineAt).getTime() - now < 7 * 86_400_000
  );
  if (!hasUrgent) return null;
  return (
    <span className="ring-surface absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-500 ring-1" />
  );
}

function RemindersPanel({ onClose }: { onClose: () => void }) {
  const { data: policies } = usePolicies();
  if (!policies) return null;

  const deadlinePolicies = policies
    .filter((p) => !p.acknowledged && p.deadlineAt)
    .sort((a, b) => new Date(a.deadlineAt!).getTime() - new Date(b.deadlineAt!).getTime())
    .slice(0, 4);

  if (deadlinePolicies.length === 0) return null;

  return (
    <div className="border-border bg-surface-alt mx-3 mt-1 mb-1 overflow-hidden rounded-[var(--radius-md)] border">
      <div className="divide-border/60 space-y-0 divide-y">
        {deadlinePolicies.map((p) => {
          const { label, dot, text } = getReminderUrgencyLabel(p.deadlineAt!);
          return (
            <Link
              key={p.id}
              href={`/policies?filter=reminders`}
              onClick={onClose}
              className="hover:bg-surface flex items-center gap-2 px-3 py-2 transition-colors"
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
              <span className="text-text-primary flex-1 truncate text-[11px]">{p.name}</span>
              <span className={`shrink-0 text-[10px] font-semibold tabular-nums ${text}`}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function NewBadge() {
  const { data: policies } = usePolicies();
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000; // eslint-disable-line react-hooks/purity
  if (!policies) return null;
  const count = policies.filter((p) => new Date(p.lastModified).getTime() > sevenDaysAgo).length;
  if (count === 0) return null;
  return (
    <span className="bg-accent ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white tabular-nums">
      {count}
    </span>
  );
}

function PendingBadge() {
  const { data: policies } = usePolicies();
  if (!policies) return null;
  const pending = policies.filter((p) => !p.acknowledged).length;
  if (pending === 0) return null;
  return (
    <span className="bg-status-unread ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white tabular-nums">
      {pending}
    </span>
  );
}

function PolicyStatusPanel() {
  const { data: policies } = usePolicies();

  if (!policies || policies.length === 0) return null;

  const acknowledged = policies.filter((p) => p.acknowledged).length;
  const pending = policies.length - acknowledged;
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000; // eslint-disable-line react-hooks/purity
  const newCount = policies.filter((p) => new Date(p.lastModified).getTime() > sevenDaysAgo).length;

  const stats = [
    {
      label: 'Pending',
      value: pending,
      dotColor: 'bg-status-unread',
      textColor: pending > 0 ? 'text-status-unread' : 'text-text-disabled',
    },
    {
      label: 'Acknowledged',
      value: acknowledged,
      dotColor: 'bg-status-read',
      textColor: acknowledged > 0 ? 'text-status-read' : 'text-text-disabled',
    },
    {
      label: 'New',
      value: newCount,
      dotColor: 'bg-accent',
      textColor: newCount > 0 ? 'text-accent' : 'text-text-disabled',
    },
  ];

  return (
    <div className="border-border bg-surface-alt mx-3 mt-1 mb-1 rounded-[var(--radius-md)] border px-3 py-2.5">
      <div className="space-y-1.5">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${s.dotColor} opacity-${s.value > 0 ? '100' : '40'}`}
              />
              <span className="text-text-secondary text-xs">{s.label}</span>
            </div>
            <span className={`text-xs font-semibold tabular-nums ${s.textColor}`}>{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const navItems = [
  {
    href: '/policies',
    label: 'Policies',
    adminOnly: false,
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
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
  {
    href: '/admin/compliance',
    label: 'Compliance',
    adminOnly: true,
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
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    href: '/admin/onboarding',
    label: 'Onboarding',
    adminOnly: true,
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
    href: '/admin/notifications',
    label: 'Notifications',
    adminOnly: true,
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
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    ),
  },
];

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: currentUser } = useCurrentUser();
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'manager';
  const isRemindersActive = pathname === '/policies' && searchParams.get('filter') === 'reminders';

  const sidebarContent = (
    <>
      {/* Brand */}
      <div className="border-border flex h-14 items-center gap-2.5 border-b px-5 md:h-[var(--topbar-height)]">
        <div className="bg-accent flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-white">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
        </div>
        <span className="text-text-primary text-sm font-bold">NFX Policies</span>

        {/* Close button — mobile only */}
        <button
          onClick={onClose}
          className="text-text-secondary hover:bg-surface-alt hover:text-text-primary ml-auto flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] md:hidden"
          aria-label="Close menu"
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
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {/* Main */}
        <div className="space-y-1">
          {navItems
            .filter((i) => !i.adminOnly)
            .map((item) => {
              const isActive = pathname.startsWith(item.href);
              const isPolicies = item.href === '/policies';
              return (
                <div key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className={[
                      'flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-accent-light text-accent'
                        : 'text-text-secondary hover:bg-surface-alt hover:text-text-primary',
                    ].join(' ')}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="flex-1">{item.label}</span>
                    {isPolicies && <PendingBadge />}
                  </Link>
                  {isPolicies && <PolicyStatusPanel />}
                </div>
              );
            })}

          {/* New Policies shortcut */}
          <Link
            href="/policies?filter=new"
            onClick={onClose}
            className="text-text-secondary hover:bg-surface-alt hover:text-text-primary flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors"
          >
            <span className="shrink-0">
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
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </span>
            <span className="flex-1">New Policies</span>
            <NewBadge />
          </Link>

          {/* Reminders */}
          <div>
            <Link
              href="/policies?filter=reminders"
              onClick={onClose}
              className={[
                'flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors',
                isRemindersActive
                  ? 'bg-red-50 text-red-600'
                  : 'text-text-secondary hover:bg-surface-alt hover:text-text-primary',
              ].join(' ')}
            >
              <span className="relative shrink-0">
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
                <RemindersDot />
              </span>
              <span className="flex-1">Reminders</span>
              <RemindersBadge />
            </Link>
            <RemindersPanel onClose={onClose} />
          </div>
        </div>

        {/* Admin Section — hidden for employees */}
        {isAdmin && (
          <div className="mt-6">
            <p className="text-text-disabled mb-2 px-3 text-xs font-semibold tracking-wider uppercase">
              Admin
            </p>
            <div className="space-y-1">
              {navItems
                .filter((i) => i.adminOnly)
                .map((item) => {
                  const isActive = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={[
                        'flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-accent-light text-accent'
                          : 'text-text-secondary hover:bg-surface-alt hover:text-text-primary',
                      ].join(' ')}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      {item.label}
                    </Link>
                  );
                })}
            </div>
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="border-border border-t px-5 py-3">
        <p className="text-text-disabled text-xs">Nickelfox Internal</p>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile drawer */}
      <aside
        className={[
          'bg-surface fixed inset-y-0 left-0 z-50 flex w-72 flex-col transition-transform duration-200 ease-out md:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside
        style={{ width: 'var(--sidebar-width)' }}
        className="border-border bg-surface hidden shrink-0 flex-col border-r md:flex"
      >
        {sidebarContent}
      </aside>
    </>
  );
}

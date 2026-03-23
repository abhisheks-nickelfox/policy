import type { PolicyFile } from '@/types/policy';

interface PolicyCardProps {
  policy: PolicyFile;
  onClick: (policy: PolicyFile) => void;
}

/* ── File-type visual config ─────────────────────────────── */
const FILE_TYPE_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  pdf: { bg: 'bg-red-50', text: 'text-red-500', label: 'PDF' },
  docx: { bg: 'bg-blue-50', text: 'text-blue-500', label: 'Word' },
  pptx: { bg: 'bg-amber-50', text: 'text-amber-500', label: 'Slides' },
  other: { bg: 'bg-slate-100', text: 'text-slate-400', label: 'Doc' },
};

const FILE_TYPE_ICONS: Record<string, React.ReactNode> = {
  pdf: (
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
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
  docx: (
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
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <line x1="10" y1="9" x2="8" y2="9" />
    </svg>
  ),
  pptx: (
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
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  ),
  other: (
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
      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <polyline points="13 2 13 9 20 9" />
    </svg>
  ),
};

function getDeadlineBadge(deadlineAt: string): { label: string; className: string } | null {
  const diff = new Date(deadlineAt).getTime() - Date.now();
  if (diff < 0) {
    const days = Math.floor(Math.abs(diff) / 86_400_000);
    return {
      label: days === 0 ? 'Due today' : `${days}d overdue`,
      className: 'bg-red-50 text-red-600 ring-1 ring-red-200',
    };
  }
  const days = Math.ceil(diff / 86_400_000);
  if (days <= 1)
    return { label: 'Due tomorrow', className: 'bg-red-50 text-red-500 ring-1 ring-red-200' };
  if (days <= 5)
    return {
      label: `Due in ${days}d`,
      className: 'bg-amber-50 text-amber-600 ring-1 ring-amber-200',
    };
  if (days <= 14)
    return { label: `Due in ${days}d`, className: 'bg-blue-50 text-blue-500 ring-1 ring-blue-200' };
  return null; // no badge for far-future deadlines
}

function getReadingTime(fileType: string): string {
  const times: Record<string, string> = {
    pdf: '~5 min',
    docx: '~4 min',
    pptx: '~3 min',
    other: '~5 min',
  };
  return times[fileType] ?? '~5 min';
}

function formatUpdatedDate(dateStr: string): string {
  const date = new Date(dateStr);
  const diffDays = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Updated today';
  if (diffDays === 1) return 'Updated yesterday';
  if (diffDays < 7) return `Updated ${diffDays}d ago`;
  if (diffDays < 30) return `Updated ${Math.floor(diffDays / 7)}w ago`;
  return `Updated ${date.toLocaleDateString('en', { month: 'short', day: 'numeric' })}`;
}

export function PolicyCard({ policy, onClick }: PolicyCardProps) {
  const typeCfg = FILE_TYPE_CONFIG[policy.fileType] ?? FILE_TYPE_CONFIG.other;
  const icon = FILE_TYPE_ICONS[policy.fileType] ?? FILE_TYPE_ICONS.other;

  return (
    <div
      onClick={() => onClick(policy)}
      className={[
        'group relative flex cursor-pointer flex-col overflow-hidden rounded-[var(--radius-lg)] border',
        'transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md',
        policy.acknowledged
          ? 'border-status-read/25 from-status-read/5 to-surface bg-gradient-to-b'
          : 'border-border bg-surface hover:border-accent/40',
      ].join(' ')}
    >
      {/* Top: acknowledged green stripe */}
      {policy.acknowledged && <div className="bg-status-read/50 h-0.5 w-full" />}

      {/* Body */}
      <div className="flex flex-1 items-start gap-3.5 p-4 sm:p-5">
        {/* File type icon */}
        <div
          className={[
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
            typeCfg.bg,
            typeCfg.text,
          ].join(' ')}
        >
          {icon}
        </div>

        <div className="min-w-0 flex-1">
          {/* Name row */}
          <div className="flex items-start justify-between gap-2">
            <p className="text-text-primary group-hover:text-accent text-sm leading-snug font-semibold transition-colors">
              {policy.name}
            </p>
            {/* Status indicator */}
            {policy.acknowledged ? (
              <span className="bg-status-read/15 text-status-read inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold">
                <svg
                  width="9"
                  height="9"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Done
              </span>
            ) : (
              <span
                className="bg-status-unread mt-1.5 h-2 w-2 shrink-0 rounded-full"
                aria-label="Pending"
              />
            )}
          </div>

          {/* File type pill + version + read time */}
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={[
                'rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase',
                typeCfg.bg,
                typeCfg.text,
              ].join(' ')}
            >
              {typeCfg.label}
            </span>
            <span className="text-text-disabled text-[11px]">v{policy.version}</span>
            {!policy.acknowledged && (
              <span className="text-text-disabled flex items-center gap-0.5 text-[11px]">
                <svg
                  width="10"
                  height="10"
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
                {getReadingTime(policy.fileType)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        className={[
          'flex items-center justify-between gap-2 border-t px-4 py-2.5 text-xs sm:px-5',
          policy.acknowledged
            ? 'border-status-read/15 bg-status-read/5'
            : 'border-border bg-surface-alt/60',
        ].join(' ')}
      >
        <span className="text-text-secondary shrink-0">
          {formatUpdatedDate(policy.lastModified)}
        </span>

        {policy.acknowledged ? (
          <span className="text-status-read">
            Ack&apos;d{' '}
            {new Date(policy.acknowledgedAt!).toLocaleDateString('en', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
        ) : policy.deadlineAt ? (
          /* Deadline badge — always visible on unread cards with a deadline */
          (() => {
            const badge = getDeadlineBadge(policy.deadlineAt);
            return badge ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
            ) : (
              <span className="text-accent flex items-center gap-1 font-semibold opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                Open to read
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </span>
            );
          })()
        ) : (
          <span className="text-accent flex items-center gap-1 font-semibold opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            Open to read
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </span>
        )}
      </div>
    </div>
  );
}

'use client';

interface ProgressBarProps {
  percentage: number;
}

export function ProgressBar({ percentage }: ProgressBarProps) {
  const isComplete = percentage >= 100;
  const clamped = Math.min(percentage, 100);

  return (
    <div className="border-border bg-surface flex items-center gap-2.5 border-b px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
      {/* Icon */}
      <span className={`shrink-0 ${isComplete ? 'text-status-read' : 'text-accent'}`}>
        {isComplete ? (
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
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        ) : (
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
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        )}
      </span>

      {/* Bar */}
      <div className="bg-border h-2 flex-1 overflow-hidden rounded-[var(--radius-full)]">
        <div
          className={`h-full rounded-[var(--radius-full)] transition-all duration-500 ease-out ${
            isComplete ? 'bg-status-read' : 'bg-accent'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>

      {/* Label */}
      <span
        className={`min-w-[3.5rem] text-right text-xs font-semibold tabular-nums ${
          isComplete ? 'text-status-read' : 'text-text-secondary'
        }`}
      >
        {isComplete ? 'Complete' : `${Math.floor(clamped)}%`}
      </span>
    </div>
  );
}

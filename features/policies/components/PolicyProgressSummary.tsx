'use client';

interface PolicyProgressSummaryProps {
  total: number;
  acknowledged: number;
}

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ≈ 251.33

function CircularRing({ percentage, isComplete }: { percentage: number; isComplete: boolean }) {
  const offset = CIRCUMFERENCE * (1 - percentage / 100);
  return (
    <svg viewBox="0 0 100 100" className="h-32 w-32" aria-hidden="true">
      {/* Track */}
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        className="text-border"
      />
      {/* Progress arc — starts at 12 o'clock */}
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={offset}
        transform="rotate(-90 50 50)"
        className={`transition-all duration-700 ease-out ${isComplete ? 'text-status-read' : 'text-accent'}`}
      />
    </svg>
  );
}

function getMotivation(pct: number, pending: number): { heading: string; body: string } {
  const p = pending === 1 ? 'policy' : 'policies';
  if (pct === 100)
    return {
      heading: 'All caught up!',
      body: "You've acknowledged every policy. Nothing left to do.",
    };
  if (pct >= 80)
    return { heading: 'Almost there!', body: `Just ${pending} ${p} left — you're so close.` };
  if (pct >= 50)
    return {
      heading: 'Halfway through!',
      body: `${pending} ${p} still need your attention. Keep it up.`,
    };
  if (pct > 0)
    return {
      heading: "You've made a start",
      body: `${pending} ${p} remaining. Take it one at a time.`,
    };
  return {
    heading: "Let's get started",
    body: 'Read and acknowledge all required policy documents below.',
  };
}

export function PolicyProgressSummary({ total, acknowledged }: PolicyProgressSummaryProps) {
  const pending = total - acknowledged;
  const percentage = total > 0 ? Math.round((acknowledged / total) * 100) : 0;
  const isComplete = total > 0 && pending === 0;
  const { heading, body } = getMotivation(percentage, pending);

  return (
    <div
      className={[
        'mb-8 overflow-hidden rounded-[var(--radius-lg)] border shadow-sm',
        isComplete
          ? 'border-status-read/25 from-status-read/5 to-status-read/10 bg-gradient-to-br'
          : 'border-border bg-surface',
      ].join(' ')}
    >
      <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start sm:gap-8">
        {/* Ring */}
        <div className="relative shrink-0">
          <CircularRing percentage={percentage} isComplete={isComplete} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`text-3xl leading-none font-bold tabular-nums ${
                isComplete ? 'text-status-read' : 'text-text-primary'
              }`}
            >
              {percentage}%
            </span>
            <span className="text-text-disabled mt-1 text-[10px] font-semibold tracking-widest uppercase">
              done
            </span>
          </div>
        </div>

        {/* Text + stats */}
        <div className="flex-1 text-center sm:text-left">
          <div className="flex items-center justify-center gap-2 sm:justify-start">
            {isComplete && (
              <span className="bg-status-read flex h-6 w-6 items-center justify-center rounded-full text-white">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            )}
            <h2
              className={`text-lg font-bold sm:text-xl ${isComplete ? 'text-status-read' : 'text-text-primary'}`}
            >
              {heading}
            </h2>
          </div>
          <p className="text-text-secondary mt-1 text-sm">{body}</p>

          {/* Stat pills */}
          <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
            <div className="border-border bg-surface-alt flex flex-col items-center rounded-[var(--radius-md)] border px-4 py-2.5 sm:items-start">
              <span className="text-text-primary text-2xl font-bold tabular-nums">{total}</span>
              <span className="text-text-secondary text-[11px]">Total</span>
            </div>
            <div
              className={[
                'flex flex-col items-center rounded-[var(--radius-md)] border px-4 py-2.5 sm:items-start',
                isComplete
                  ? 'border-status-read/20 bg-status-read/10'
                  : acknowledged > 0
                    ? 'border-accent/20 bg-accent/10'
                    : 'border-border bg-surface-alt',
              ].join(' ')}
            >
              <span
                className={`text-2xl font-bold tabular-nums ${isComplete ? 'text-status-read' : acknowledged > 0 ? 'text-accent' : 'text-text-disabled'}`}
              >
                {acknowledged}
              </span>
              <span className="text-text-secondary text-[11px]">Acknowledged</span>
            </div>
            <div
              className={[
                'flex flex-col items-center rounded-[var(--radius-md)] border px-4 py-2.5 sm:items-start',
                pending > 0
                  ? 'border-status-unread/20 bg-status-unread/10'
                  : 'border-border bg-surface-alt',
              ].join(' ')}
            >
              <span
                className={`text-2xl font-bold tabular-nums ${pending > 0 ? 'text-status-unread' : 'text-text-disabled'}`}
              >
                {pending}
              </span>
              <span className="text-text-secondary text-[11px]">Pending</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom progress track */}
      {!isComplete && total > 0 && (
        <div className="border-border border-t px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="bg-border h-1.5 flex-1 overflow-hidden rounded-full">
              <div
                className="bg-accent h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <span className="text-text-secondary shrink-0 text-xs font-semibold tabular-nums">
              {acknowledged} of {total}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

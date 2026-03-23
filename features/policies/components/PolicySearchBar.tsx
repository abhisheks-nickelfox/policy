'use client';

interface PolicySearchBarProps {
  value: string;
  onChange: (v: string) => void;
  total: number;
  filtered: number;
}

export function PolicySearchBar({ value, onChange, total, filtered }: PolicySearchBarProps) {
  return (
    <div className="flex flex-1 items-center gap-3">
      <div className="relative flex-1">
        <svg
          className="text-text-disabled pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          placeholder="Search policies…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="border-border bg-surface text-text-primary placeholder:text-text-disabled focus:border-accent focus:ring-accent/20 w-full rounded-[var(--radius-md)] border py-2 pr-4 pl-9 text-sm focus:ring-2 focus:outline-none"
        />
        {value && (
          <button
            onClick={() => onChange('')}
            className="text-text-disabled hover:text-text-primary absolute top-1/2 right-3 -translate-y-1/2"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>
      {value && (
        <span className="text-text-secondary shrink-0 text-xs">
          {filtered} of {total}
        </span>
      )}
    </div>
  );
}

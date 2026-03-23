'use client';

export type SortOption = 'newest' | 'oldest' | 'name-asc' | 'name-desc' | 'pending' | 'deadline';

interface PolicySortBarProps {
  value: SortOption;
  onChange: (v: SortOption) => void;
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Last modified (newest first)' },
  { value: 'oldest', label: 'Last modified (oldest first)' },
  { value: 'name-asc', label: 'Name A → Z' },
  { value: 'name-desc', label: 'Name Z → A' },
  { value: 'pending', label: 'Pending first' },
  { value: 'deadline', label: 'By deadline' },
];

export function PolicySortBar({ value, onChange }: PolicySortBarProps) {
  return (
    <div className="relative flex shrink-0 items-center">
      {/* Sort icon */}
      <svg
        className="text-text-disabled pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="6" y1="12" x2="18" y2="12" />
        <line x1="9" y1="18" x2="15" y2="18" />
      </svg>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortOption)}
        className="border-border bg-surface text-text-primary focus:border-accent focus:ring-accent/20 appearance-none rounded-[var(--radius-md)] border py-2 pr-8 pl-8 text-sm focus:ring-2 focus:outline-none"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {/* Chevron icon */}
      <svg
        className="text-text-disabled pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </div>
  );
}

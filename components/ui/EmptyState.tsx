interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center sm:py-16">
      {icon ? (
        <div className="bg-surface-alt text-text-secondary mb-4 flex h-14 w-14 items-center justify-center rounded-[var(--radius-full)]">
          {icon}
        </div>
      ) : (
        <div className="bg-surface-alt text-text-secondary mb-4 flex h-14 w-14 items-center justify-center rounded-[var(--radius-full)]">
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
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        </div>
      )}
      <h3 className="text-text-primary mb-1 text-base font-semibold">{title}</h3>
      {description && <p className="text-text-secondary mb-4 max-w-sm text-sm">{description}</p>}
      {action}
    </div>
  );
}

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export function Card({ children, className = '', onClick }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={[
        'border-border bg-surface rounded-[var(--radius-lg)] border p-4 shadow-sm sm:p-6',
        'transition-shadow duration-150',
        onClick ? 'cursor-pointer hover:shadow-md' : '',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

const sizeClasses = {
  sm: 'h-4 w-4 border',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-2',
};

export function LoadingSpinner({ size = 'md', className = '', label }: LoadingSpinnerProps) {
  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      <div
        className={[
          'border-border border-t-accent animate-spin rounded-[var(--radius-full)]',
          sizeClasses[size],
        ].join(' ')}
        role="status"
        aria-label={label ?? 'Loading'}
      />
      {label && <p className="text-text-secondary text-sm">{label}</p>}
    </div>
  );
}

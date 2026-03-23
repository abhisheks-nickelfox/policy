import { Badge } from '@/components/ui/Badge';

type CompletionStatus = 'not_started' | 'in_progress' | 'completed';

const STATUS_CONFIG: Record<
  CompletionStatus,
  { variant: 'read' | 'unread' | 'neutral'; label: string }
> = {
  not_started: { variant: 'unread', label: 'Not Started' },
  in_progress: { variant: 'neutral', label: 'In Progress' },
  completed: { variant: 'read', label: 'Completed' },
};

interface StatusBadgeProps {
  status: CompletionStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  return <Badge variant={config.variant} label={config.label} />;
}

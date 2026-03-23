import { useMutation } from '@tanstack/react-query';

interface LogReadEventInput {
  documentId: string;
  totalPages?: number;
}

interface CompletionRules {
  min_time_seconds: number;
  min_scroll_depth: number;
  min_pages_ratio: number;
}

interface LogReadEventOutput {
  readEventId: string;
  completionRules: CompletionRules;
}

async function logReadEvent(input: LogReadEventInput): Promise<LogReadEventOutput> {
  const res = await fetch('/api/read-events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error('[logReadEvent] POST failed:', res.status, body, 'input:', input);
    throw new Error(`Failed to log read event: ${res.status} ${body}`);
  }
  return res.json();
}

export function useLogReadEvent() {
  return useMutation({
    mutationFn: logReadEvent,
  });
}

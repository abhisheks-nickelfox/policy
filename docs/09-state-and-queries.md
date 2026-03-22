# Task 09 — State Management (TanStack Query + Zustand)

## Goal

Set up TanStack Query for all server state and Zustand for UI state. Create the query/mutation hooks that the policy feature components will consume.

---

## Files to Create

- `lib/queryClient.ts`
- `features/policies/queries/policyQueries.ts`
- `features/policies/queries/acknowledgementQueries.ts`
- `features/policies/queries/complianceQueries.ts` — **NEW** HR dashboard queries
- `features/policies/mutations/useLogReadEvent.ts` — **UPDATED** returns completionRules
- `features/policies/mutations/useAcknowledge.ts`
- `features/policies/hooks/usePolicies.ts`
- `features/policies/hooks/useAcknowledgements.ts`
- `features/policies/hooks/useReadingProgress.ts` — **NEW** (defined in Task 08)
- `features/policies/hooks/useCompliance.ts` — **NEW** HR dashboard hook
- `features/policies/store/policyStore.ts` — **UPDATED** with completionRules

---

## Step-by-Step Tasks

### 1. Query client — `lib/queryClient.ts`

```typescript
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,    // 5 minutes — policy list doesn't change often
      gcTime: 1000 * 60 * 10,      // 10 minutes garbage collection
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
```

### 2. Policy query keys & fetch functions — `features/policies/queries/policyQueries.ts`

```typescript
import type { PolicyFile } from '@/types/policy';

// Query key factory — centralised to prevent typos and enable targeted invalidation
export const policyKeys = {
  all: ['policies'] as const,
  list: () => [...policyKeys.all, 'list'] as const,
  detail: (id: string) => [...policyKeys.all, 'detail', id] as const,
};

export async function fetchPolicies(): Promise<PolicyFile[]> {
  const res = await fetch('/api/policies');
  if (!res.ok) throw new Error('Failed to fetch policies');
  return res.json();
}
```

### 3. Acknowledgement query keys & fetch — `features/policies/queries/acknowledgementQueries.ts`

```typescript
export const ackKeys = {
  all: ['acknowledgements'] as const,
  mine: () => [...ackKeys.all, 'mine'] as const,
};

export interface AckRecord {
  document_id: string;
  document_version: string;
  acknowledged_at: string;
}

export async function fetchMyAcknowledgements(): Promise<AckRecord[]> {
  const res = await fetch('/api/me/acknowledgements');
  if (!res.ok) throw new Error('Failed to fetch acknowledgements');
  return res.json();
}
```

### 4. Policies hook — `features/policies/hooks/usePolicies.ts`

```typescript
import { useQuery } from '@tanstack/react-query';
import { policyKeys, fetchPolicies } from '../queries/policyQueries';

export function usePolicies() {
  return useQuery({
    queryKey: policyKeys.list(),
    queryFn: fetchPolicies,
  });
}
```

### 5. Acknowledgements hook — `features/policies/hooks/useAcknowledgements.ts`

```typescript
import { useQuery } from '@tanstack/react-query';
import { ackKeys, fetchMyAcknowledgements } from '../queries/acknowledgementQueries';

export function useAcknowledgements() {
  return useQuery({
    queryKey: ackKeys.mine(),
    queryFn: fetchMyAcknowledgements,
  });
}
```

### 6. Log read event mutation — `features/policies/mutations/useLogReadEvent.ts`

Called when the user opens the document viewer. Returns the `readEventId` **and `completionRules`** so the client knows the thresholds for displaying progress.

```typescript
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
  if (!res.ok) throw new Error('Failed to log read event');
  return res.json();
}

export function useLogReadEvent() {
  return useMutation({
    mutationFn: logReadEvent,
  });
}
```

### 7. Acknowledge mutation — `features/policies/mutations/useAcknowledge.ts`

Called when the user clicks "I have read this document". Invalidates the policy list cache so `acknowledged: true` is reflected immediately.

```typescript
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { policyKeys } from '../queries/policyQueries';
import { ackKeys } from '../queries/acknowledgementQueries';

interface AcknowledgeInput {
  documentId: string;
  readEventId: string;
  documentVersion: string;
}

async function submitAcknowledgement(input: AcknowledgeInput): Promise<void> {
  const res = await fetch('/api/acknowledgements', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error('Failed to submit acknowledgement');
}

export function useAcknowledge() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: submitAcknowledgement,
    onSuccess: () => {
      // Invalidate policy list so acknowledged status refreshes
      queryClient.invalidateQueries({ queryKey: policyKeys.list() });
      queryClient.invalidateQueries({ queryKey: ackKeys.mine() });
    },
  });
}
```

### 8. Policy UI store — `features/policies/store/policyStore.ts`

Only UI state (no server data) lives here. **Updated** to also store `completionRules` returned from the read-event API.

```typescript
import { create } from 'zustand';

interface CompletionRules {
  min_time_seconds: number;
  min_scroll_depth: number;
  min_pages_ratio: number;
}

interface PolicyViewerState {
  // Currently open document
  openDocumentId: string | null;
  openDocumentName: string | null;

  // Read event ID returned by the API when viewer opens
  currentReadEventId: string | null;

  // Completion rules for the current org (returned by POST /api/read-events)
  completionRules: CompletionRules | null;

  // Actions
  openViewer: (id: string, name: string) => void;
  closeViewer: () => void;
  setReadEventId: (id: string) => void;
  setCompletionRules: (rules: CompletionRules) => void;
}

export const usePolicyStore = create<PolicyViewerState>((set) => ({
  openDocumentId: null,
  openDocumentName: null,
  currentReadEventId: null,
  completionRules: null,

  openViewer: (id, name) =>
    set({
      openDocumentId: id,
      openDocumentName: name,
      currentReadEventId: null,
      completionRules: null,
    }),

  closeViewer: () =>
    set({
      openDocumentId: null,
      openDocumentName: null,
      currentReadEventId: null,
      completionRules: null,
    }),

  setReadEventId: (id) => set({ currentReadEventId: id }),
  setCompletionRules: (rules) => set({ completionRules: rules }),
}));
```

### 9. Policy viewer state hook — `features/policies/hooks/usePolicyViewer.ts`

**Updated**: Now stores `completionRules` from the read-event response and exposes `currentReadEventId` and `completionRules` for the progress tracker.

```typescript
import { useEffect } from 'react';
import { usePolicyStore } from '../store/policyStore';
import { useLogReadEvent } from '../mutations/useLogReadEvent';
import { useAcknowledge } from '../mutations/useAcknowledge';

export function usePolicyViewer(documentId: string | null, documentVersion: string | null) {
  const {
    currentReadEventId,
    completionRules,
    setReadEventId,
    setCompletionRules,
  } = usePolicyStore();
  const logReadEvent = useLogReadEvent();
  const acknowledge = useAcknowledge();

  // Log read event when viewer opens — also receives completionRules
  useEffect(() => {
    if (!documentId) return;

    logReadEvent.mutate(
      { documentId },
      {
        onSuccess: (data) => {
          setReadEventId(data.readEventId);
          setCompletionRules(data.completionRules);
        },
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  function handleAcknowledge() {
    if (!documentId || !currentReadEventId || !documentVersion) return;

    acknowledge.mutate({
      documentId,
      readEventId: currentReadEventId,
      documentVersion,
    });
  }

  return {
    isAcknowledging: acknowledge.isPending,
    hasAcknowledged: acknowledge.isSuccess,
    handleAcknowledge,
    currentReadEventId,
    completionRules,
  };
}
```

### 10. Compliance queries — `features/policies/queries/complianceQueries.ts`

Query keys and fetch functions for the HR compliance dashboard.

```typescript
export const complianceKeys = {
  all: ['compliance'] as const,
  dashboard: (documentId?: string) =>
    [...complianceKeys.all, 'dashboard', documentId ?? 'all'] as const,
};

export interface ComplianceRow {
  user_id: string;
  email: string;
  display_name: string;
  document_id: string;
  document_name: string;
  completion_status: 'not_started' | 'in_progress' | 'completed';
  progress_percentage: number;
  duration_seconds: number | null;
  scroll_depth: number | null;
  pages_viewed: number | null;
  total_pages: number | null;
  acknowledged_at: string | null;
  deadline_at: string | null;
}

export interface ComplianceSummary {
  total: number;
  completed: number;
  in_progress: number;
  not_started: number;
  overdue: number;
}

export interface ComplianceResponse {
  summary: ComplianceSummary;
  rows: ComplianceRow[];
}

export async function fetchComplianceDashboard(documentId?: string): Promise<ComplianceResponse> {
  const url = documentId
    ? `/api/admin/compliance?documentId=${documentId}`
    : '/api/admin/compliance';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch compliance data');
  return res.json();
}
```

### 11. Compliance hook — `features/policies/hooks/useCompliance.ts`

```typescript
import { useQuery } from '@tanstack/react-query';
import { complianceKeys, fetchComplianceDashboard } from '../queries/complianceQueries';

export function useCompliance(documentId?: string) {
  return useQuery({
    queryKey: complianceKeys.dashboard(documentId),
    queryFn: () => fetchComplianceDashboard(documentId),
  });
}
```

---

## State Management Decision Rules

Use **TanStack Query** for:
- Any data that comes from an API endpoint
- Any data that needs caching, loading states, or error handling
- Any action that modifies server state (useMutation)
- HR compliance dashboard data (`useCompliance`)

Use **Zustand** for:
- Which document is currently open in the viewer
- Current `readEventId` and `completionRules` for the active viewer session
- Whether the sidebar is collapsed (on mobile)
- Any ephemeral UI state that does not need to be persisted or shared with the server

Use **`useReadingProgress` hook** (refs + intervals) for:
- Real-time scroll depth, page tracking, and time tracking during reading
- Periodic PATCH calls to server — **not** via TanStack Query (these are fire-and-forget progress reports)

**Never** store API responses directly in Zustand — use TanStack Query cache.

---

## Acceptance Criteria

- [ ] `usePolicies()` returns `{ data, isLoading, error }` and refetches after 5 minutes
- [ ] `useAcknowledge()` invalidates the policy list cache on success — `PolicyCard` shows `acknowledged: true` without page refresh
- [ ] `useLogReadEvent()` fires when `PolicyViewer` mounts and stores both `readEventId` and `completionRules`
- [ ] `policyStore` correctly tracks `openDocumentId`, `currentReadEventId`, and `completionRules`
- [ ] `usePolicyViewer` exposes `currentReadEventId` and `completionRules` for the progress tracker
- [ ] `useCompliance()` returns compliance summary + rows for the HR dashboard
- [ ] `QueryClientProvider` is present in the dashboard layout (via `SessionGuard`)

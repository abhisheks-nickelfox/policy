# Task 08 — Policy Feature Components

## Goal

Build the full policy document feature: the list page, individual policy cards with read/unread badges, the document viewer (PDF and DOCX branches), and the acknowledgement banner.

**Prerequisite**: Complete tasks 07 (UI components) and 09 (state & queries) first.

---

## Files to Create

- `features/policies/validators/policySchema.ts`
- `features/policies/components/ReadBadge.tsx`
- `features/policies/components/PolicyCard.tsx`
- `features/policies/components/PolicyList.tsx`
- `features/policies/components/PdfViewer.tsx`
- `features/policies/components/DocxViewer.tsx`
- `features/policies/components/ProgressBar.tsx` — **NEW** visual progress indicator
- `features/policies/components/AcknowledgementBanner.tsx` — **UPDATED** with progress gating
- `features/policies/components/PolicyViewer.tsx` — **UPDATED** with progress tracking
- `features/policies/hooks/useReadingProgress.ts` — **NEW** scroll/page/time tracker
- `app/(dashboard)/policies/page.tsx`
- `app/(dashboard)/policies/[id]/page.tsx`

---

## Step-by-Step Tasks

### 1. Zod validators — `features/policies/validators/policySchema.ts`

```typescript
import { z } from 'zod';

export const policyFileSchema = z.object({
  id: z.string().uuid(),
  sharepointItemId: z.string().min(1),
  name: z.string().min(1),
  fileType: z.enum(['pdf', 'docx', 'pptx', 'other']),
  version: z.string(),
  acknowledged: z.boolean(),
  acknowledgedAt: z.string().nullable(),
});

export type PolicyFile = z.infer<typeof policyFileSchema>;
```

### 2. ReadBadge — `features/policies/components/ReadBadge.tsx`

```typescript
import { Badge } from '@/components/ui/Badge';

interface ReadBadgeProps {
  acknowledged: boolean;
}

export function ReadBadge({ acknowledged }: ReadBadgeProps) {
  return (
    <Badge
      variant={acknowledged ? 'read' : 'unread'}
      label={acknowledged ? 'Read' : 'Unread'}
    />
  );
}
```

### 3. PolicyCard — `features/policies/components/PolicyCard.tsx`

```typescript
import { Card } from '@/components/ui/Card';
import { ReadBadge } from './ReadBadge';
import type { PolicyFile } from '@/types/policy';

interface PolicyCardProps {
  policy: PolicyFile;
  onClick: (policy: PolicyFile) => void;
}

const FILE_TYPE_LABELS: Record<string, string> = {
  pdf: 'PDF',
  docx: 'Word',
  pptx: 'PowerPoint',
  other: 'Document',
};

export function PolicyCard({ policy, onClick }: PolicyCardProps) {
  return (
    <Card onClick={() => onClick(policy)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text-primary">{policy.name}</p>
          <p className="mt-1 text-xs text-text-secondary">
            {FILE_TYPE_LABELS[policy.fileType] ?? 'Document'}
          </p>
        </div>
        <ReadBadge acknowledged={policy.acknowledged} />
      </div>
      {policy.acknowledgedAt && (
        <p className="mt-3 text-xs text-text-secondary">
          Acknowledged on {new Date(policy.acknowledgedAt).toLocaleDateString()}
        </p>
      )}
    </Card>
  );
}
```

### 4. PolicyList — `features/policies/components/PolicyList.tsx`

```typescript
'use client';

import { usePolicies } from '../hooks/usePolicies';
import { usePolicyStore } from '../store/policyStore';
import { PolicyCard } from './PolicyCard';
import { PolicyViewer } from './PolicyViewer';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import type { PolicyFile } from '@/types/policy';

export function PolicyList() {
  const { data: policies, isLoading, error } = usePolicies();
  const { openViewer } = usePolicyStore();

  function handleCardClick(policy: PolicyFile) {
    openViewer(policy.id, policy.name);
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Failed to load policies"
        description="There was a problem fetching documents. Please refresh the page."
      />
    );
  }

  if (!policies || policies.length === 0) {
    return (
      <EmptyState
        title="No policies found"
        description="No policy documents have been added to the shared folder yet."
      />
    );
  }

  const unread = policies.filter((p) => !p.acknowledged);
  const read = policies.filter((p) => p.acknowledged);

  return (
    <>
      <div className="space-y-8">
        {unread.length > 0 && (
          <section>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-text-secondary">
              Requires your attention ({unread.length})
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {unread.map((policy) => (
                <PolicyCard key={policy.id} policy={policy} onClick={handleCardClick} />
              ))}
            </div>
          </section>
        )}
        {read.length > 0 && (
          <section>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-text-secondary">
              Completed ({read.length})
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {read.map((policy) => (
                <PolicyCard key={policy.id} policy={policy} onClick={handleCardClick} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Document viewer modal — rendered outside the grid */}
      <PolicyViewer />
    </>
  );
}
```

### 5. PdfViewer — `features/policies/components/PdfViewer.tsx`

Now wired to report page changes and total page count to the progress tracker.

```typescript
'use client';

import { useCallback } from 'react';
import { Worker, Viewer, type DocumentLoadEvent, type PageChangeEvent } from '@react-pdf-viewer/core';
import { toolbarPlugin, type ToolbarSlot } from '@react-pdf-viewer/toolbar';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/toolbar/lib/styles/index.css';

interface PdfViewerProps {
  documentId: string;
  onPageChange?: (currentPage: number) => void;
  onDocumentLoad?: (totalPages: number) => void;
}

export function PdfViewer({ documentId, onPageChange, onDocumentLoad }: PdfViewerProps) {
  const toolbarPluginInstance = toolbarPlugin();
  const { renderDefaultToolbar, Toolbar } = toolbarPluginInstance;

  const transform = (slot: ToolbarSlot) => ({
    ...slot,
    Download: () => null,
    DownloadMenuItem: () => null,
    Print: () => null,
    PrintMenuItem: () => null,
    Open: () => null,
    OpenMenuItem: () => null,
  });

  const handleDocumentLoad = useCallback((e: DocumentLoadEvent) => {
    onDocumentLoad?.(e.doc.numPages);
  }, [onDocumentLoad]);

  const handlePageChange = useCallback((e: PageChangeEvent) => {
    onPageChange?.(e.currentPage + 1); // 0-indexed → 1-indexed
  }, [onPageChange]);

  return (
    <div className="h-full w-full overflow-hidden rounded-[var(--radius-md)] border border-border">
      <Worker workerUrl="/pdf.worker.min.js">
        <div className="flex h-full flex-col">
          <div className="border-b border-border bg-surface px-2 py-1">
            <Toolbar>{renderDefaultToolbar(transform)}</Toolbar>
          </div>
          <div className="flex-1 overflow-hidden">
            <Viewer
              fileUrl={`/api/policies/${documentId}`}
              plugins={[toolbarPluginInstance]}
              onDocumentLoad={handleDocumentLoad}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </Worker>
    </div>
  );
}
```

### 6. DocxViewer — `features/policies/components/DocxViewer.tsx`

Now tracks scroll depth via `onScroll` and reports it to the progress tracker.

```typescript
'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface DocxViewerProps {
  documentId: string;
  onScrollProgress?: (scrollDepth: number) => void;
}

export function DocxViewer({ documentId, onScrollProgress }: DocxViewerProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsLoading(true);
    setError(null);

    fetch(`/api/policies/${documentId}/html`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load document');
        return res.json();
      })
      .then((data: { html: string }) => setHtml(data.html))
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [documentId]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const scrollDepth = Math.round(
      ((el.scrollTop + el.clientHeight) / el.scrollHeight) * 100
    );
    onScrollProgress?.(scrollDepth);
  }, [onScrollProgress]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !html) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm font-medium text-text-primary">Preview unavailable</p>
        <p className="mt-1 text-xs text-text-secondary">
          This document format cannot be previewed. Please contact IT support.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="policy-docx-body mx-auto max-w-3xl overflow-auto px-8 py-6"
      onContextMenu={(e) => e.preventDefault()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
```

### 7. ProgressBar — `features/policies/components/ProgressBar.tsx`

Visual progress indicator that shows reading completion as 10%, 20%, 30% … 100%. Displayed inside the PolicyViewer so the user always knows how much progress they've made.

```typescript
'use client';

interface ProgressBarProps {
  percentage: number; // 0-100
}

export function ProgressBar({ percentage }: ProgressBarProps) {
  // Snap to nearest 10 for display label
  const displayPercentage = Math.min(Math.floor(percentage / 10) * 10, 100);
  const isComplete = percentage >= 100;

  return (
    <div className="flex items-center gap-3 px-6 py-3 border-b border-border bg-surface">
      {/* Progress bar track */}
      <div className="flex-1 h-2 rounded-full bg-border overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isComplete ? 'bg-status-read' : 'bg-accent'
          }`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>

      {/* Percentage label */}
      <span
        className={`text-xs font-semibold tabular-nums min-w-[3rem] text-right ${
          isComplete ? 'text-status-read' : 'text-text-secondary'
        }`}
      >
        {isComplete ? '100%' : `${displayPercentage}%`}
      </span>

      {/* Status text */}
      <span className="text-xs text-text-secondary">
        {isComplete ? 'Complete' : 'Reading…'}
      </span>
    </div>
  );
}
```

### 8. Reading Progress Tracker Hook — `features/policies/hooks/useReadingProgress.ts`

Core hook that tracks scroll depth, pages viewed, and time spent. Reports progress to the server every 5 seconds via `PATCH /api/read-events/[id]`. The progress percentage is computed server-side against the org's completion rules.

```typescript
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface CompletionRules {
  min_time_seconds: number;
  min_scroll_depth: number;
  min_pages_ratio: number;
}

interface ReadingProgressState {
  progressPercentage: number;
  canAcknowledge: boolean;
  durationSeconds: number;
  scrollDepth: number;
  pagesViewed: number;
  totalPages: number | null;
}

interface UseReadingProgressOptions {
  readEventId: string | null;
  completionRules: CompletionRules | null;
  reportIntervalMs?: number; // default 5000
}

export function useReadingProgress({
  readEventId,
  completionRules,
  reportIntervalMs = 5000,
}: UseReadingProgressOptions) {
  const [state, setState] = useState<ReadingProgressState>({
    progressPercentage: 0,
    canAcknowledge: false,
    durationSeconds: 0,
    scrollDepth: 0,
    pagesViewed: 0,
    totalPages: null,
  });

  // Track metrics in refs to avoid stale closures in the interval
  const metricsRef = useRef({
    scrollDepth: 0,
    pagesViewedSet: new Set<number>(),
    totalPages: null as number | null,
    lastPage: 0,
    startTime: Date.now(),
  });

  // Called by PdfViewer when document loads
  const handleDocumentLoad = useCallback((totalPages: number) => {
    metricsRef.current.totalPages = totalPages;
    setState((prev) => ({ ...prev, totalPages }));
  }, []);

  // Called by PdfViewer on page change
  const handlePageChange = useCallback((pageNumber: number) => {
    metricsRef.current.pagesViewedSet.add(pageNumber);
    metricsRef.current.lastPage = pageNumber;
    setState((prev) => ({
      ...prev,
      pagesViewed: metricsRef.current.pagesViewedSet.size,
    }));
  }, []);

  // Called by DocxViewer on scroll — or by PdfViewer's scroll container
  const handleScrollProgress = useCallback((depth: number) => {
    // Only track the maximum scroll depth reached
    if (depth > metricsRef.current.scrollDepth) {
      metricsRef.current.scrollDepth = depth;
      setState((prev) => ({ ...prev, scrollDepth: depth }));
    }
  }, []);

  // Periodic progress reporting to server
  useEffect(() => {
    if (!readEventId) return;

    const interval = setInterval(async () => {
      const m = metricsRef.current;
      const durationSeconds = Math.floor((Date.now() - m.startTime) / 1000);

      try {
        const res = await fetch(`/api/read-events/${readEventId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            durationSeconds,
            scrollDepth: m.scrollDepth,
            pagesViewed: m.pagesViewedSet.size,
            totalPages: m.totalPages ?? undefined,
            lastPage: m.lastPage,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setState((prev) => ({
            ...prev,
            progressPercentage: data.progress_percentage,
            canAcknowledge: data.canAcknowledge,
            durationSeconds,
          }));
        }
      } catch {
        // Silently fail — progress will be reported on next interval
      }
    }, reportIntervalMs);

    return () => clearInterval(interval);
  }, [readEventId, reportIntervalMs]);

  // Reset metrics when readEventId changes (new document opened)
  useEffect(() => {
    metricsRef.current = {
      scrollDepth: 0,
      pagesViewedSet: new Set(),
      totalPages: null,
      lastPage: 0,
      startTime: Date.now(),
    };
    setState({
      progressPercentage: 0,
      canAcknowledge: false,
      durationSeconds: 0,
      scrollDepth: 0,
      pagesViewed: 0,
      totalPages: null,
    });
  }, [readEventId]);

  return {
    ...state,
    handleDocumentLoad,
    handlePageChange,
    handleScrollProgress,
  };
}
```

### 9. AcknowledgementBanner — `features/policies/components/AcknowledgementBanner.tsx`

**Updated**: The acknowledge button is now **disabled until `canAcknowledge` is true** (progress >= 100%). Shows progress hint when requirements aren't met.

```typescript
'use client';

import { Button } from '@/components/ui/Button';

interface AcknowledgementBannerProps {
  acknowledged: boolean;
  isLoading: boolean;
  canAcknowledge: boolean;
  progressPercentage: number;
  onAcknowledge: () => void;
}

export function AcknowledgementBanner({
  acknowledged,
  isLoading,
  canAcknowledge,
  progressPercentage,
  onAcknowledge,
}: AcknowledgementBannerProps) {
  if (acknowledged) {
    return (
      <div className="flex items-center gap-2 border-t border-border bg-accent-light px-6 py-4">
        <span className="text-sm font-medium text-status-read">
          ✓ You have acknowledged this document
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between border-t border-border bg-surface px-6 py-4">
      <div>
        {canAcknowledge ? (
          <p className="text-sm text-status-read font-medium">
            Reading complete — you can now acknowledge this document.
          </p>
        ) : (
          <p className="text-sm text-text-secondary">
            Keep reading to unlock acknowledgement ({progressPercentage}% complete)
          </p>
        )}
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={onAcknowledge}
        isLoading={isLoading}
        disabled={!canAcknowledge || isLoading}
      >
        I have read this document
      </Button>
    </div>
  );
}
```

### 10. PolicyViewer — `features/policies/components/PolicyViewer.tsx`

**Updated orchestrator**: Now integrates `useReadingProgress` to track engagement, shows `ProgressBar`, and passes tracking callbacks to PdfViewer/DocxViewer. The acknowledge button only becomes active when server-validated progress hits 100%.

```typescript
'use client';

import { usePolicyStore } from '../store/policyStore';
import { usePolicies } from '../hooks/usePolicies';
import { usePolicyViewer } from '../hooks/usePolicyViewer';
import { useReadingProgress } from '../hooks/useReadingProgress';
import { Modal } from '@/components/ui/Modal';
import { PdfViewer } from './PdfViewer';
import { DocxViewer } from './DocxViewer';
import { ProgressBar } from './ProgressBar';
import { AcknowledgementBanner } from './AcknowledgementBanner';
import { isPreviewSupported } from '@/utils/fileUtils';

export function PolicyViewer() {
  const { openDocumentId, openDocumentName, closeViewer } = usePolicyStore();
  const { data: policies } = usePolicies();

  const currentPolicy = policies?.find((p) => p.id === openDocumentId) ?? null;

  const {
    isAcknowledging,
    hasAcknowledged,
    handleAcknowledge,
    currentReadEventId,
    completionRules,
  } = usePolicyViewer(openDocumentId, currentPolicy?.version ?? null);

  const {
    progressPercentage,
    canAcknowledge,
    handleDocumentLoad,
    handlePageChange,
    handleScrollProgress,
  } = useReadingProgress({
    readEventId: currentReadEventId,
    completionRules,
  });

  const isAcknowledged = hasAcknowledged || (currentPolicy?.acknowledged ?? false);

  if (!openDocumentId || !currentPolicy) return null;

  const canPreview = isPreviewSupported(currentPolicy.fileType);

  return (
    <Modal
      isOpen={!!openDocumentId}
      onClose={closeViewer}
      title={openDocumentName ?? 'Document'}
      size="full"
    >
      <div className="flex h-full flex-col">
        {/* Progress bar — always visible when not yet acknowledged */}
        {!isAcknowledged && (
          <ProgressBar percentage={progressPercentage} />
        )}

        {/* Document viewer area */}
        <div className="flex-1 overflow-auto">
          {!canPreview ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-text-primary">Preview not available</p>
              <p className="mt-1 text-xs text-text-secondary">
                This file type ({currentPolicy.fileType}) cannot be previewed in the browser.
              </p>
            </div>
          ) : currentPolicy.fileType === 'pdf' ? (
            <PdfViewer
              documentId={openDocumentId}
              onDocumentLoad={handleDocumentLoad}
              onPageChange={handlePageChange}
            />
          ) : (
            <DocxViewer
              documentId={openDocumentId}
              onScrollProgress={handleScrollProgress}
            />
          )}
        </div>

        {/* Acknowledgement banner pinned to bottom — button disabled until progress = 100% */}
        <AcknowledgementBanner
          acknowledged={isAcknowledged}
          isLoading={isAcknowledging}
          canAcknowledge={canAcknowledge}
          progressPercentage={progressPercentage}
          onAcknowledge={handleAcknowledge}
        />
      </div>
    </Modal>
  );
}
```

### 9. Policies list page — `app/(dashboard)/policies/page.tsx`

```typescript
import { PolicyList } from '@/features/policies/components/PolicyList';

export const metadata = { title: 'Policies — NFX' };

export default function PoliciesPage() {
  return (
    <div className="px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Company Policies</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Read and acknowledge all required policy documents.
        </p>
      </div>
      <PolicyList />
    </div>
  );
}
```

---

## Acceptance Criteria

- [ ] Policy list page shows all documents from SharePoint with read/unread badges
- [ ] Unread documents appear in a "Requires your attention" section above completed ones
- [ ] Clicking a `PolicyCard` opens the `PolicyViewer` modal
- [ ] PDF documents render in the viewer with no Download, Print, or Open buttons visible
- [ ] DOCX documents render as HTML in the viewer; right-click context menu is disabled
- [ ] **ProgressBar** is visible inside the viewer for unacknowledged documents, showing progress as 0% → 10% → 20% → … → 100%
- [ ] Progress updates every 5 seconds via `PATCH /api/read-events/[id]`
- [ ] PdfViewer reports `onPageChange` and `onDocumentLoad` to the progress tracker
- [ ] DocxViewer reports `onScrollProgress` to the progress tracker
- [ ] **Acknowledge button is disabled** until `progress_percentage >= 100%` (server-validated)
- [ ] Banner shows "Keep reading to unlock acknowledgement (X% complete)" when progress < 100%
- [ ] Banner shows "Reading complete — you can now acknowledge this document." when progress = 100%
- [ ] Clicking the acknowledgement button fires the mutation; banner updates to "✓ Acknowledged" on success
- [ ] Server **rejects** acknowledgement with 422 if completion thresholds are not met
- [ ] After acknowledgement, the `PolicyCard` badge updates to "Read" without page refresh
- [ ] Closing the modal and reopening the same document shows it as acknowledged
- [ ] Unsupported file types show a "Preview not available" message

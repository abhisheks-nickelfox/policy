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
  reportIntervalMs?: number;
}

const INITIAL_STATE: ReadingProgressState = {
  progressPercentage: 0,
  canAcknowledge: false,
  durationSeconds: 0,
  scrollDepth: 0,
  pagesViewed: 0,
  totalPages: null,
};

export function useReadingProgress({
  readEventId,
  reportIntervalMs = 5000,
}: UseReadingProgressOptions) {
  const [state, setState] = useState<ReadingProgressState>(INITIAL_STATE);
  const metricsRef = useRef({
    scrollDepth: 0,
    pagesViewedSet: new Set<number>(),
    totalPages: null as number | null,
    lastPage: 0,
    startTime: 0,
  });

  const handleDocumentLoad = useCallback((totalPages: number) => {
    metricsRef.current.totalPages = totalPages;
    setState((prev) => ({ ...prev, totalPages }));
  }, []);

  const handlePageChange = useCallback((pageNumber: number) => {
    metricsRef.current.pagesViewedSet.add(pageNumber);
    metricsRef.current.lastPage = pageNumber;
    setState((prev) => ({
      ...prev,
      pagesViewed: metricsRef.current.pagesViewedSet.size,
    }));
  }, []);

  const handleScrollProgress = useCallback((depth: number) => {
    if (depth > metricsRef.current.scrollDepth) {
      metricsRef.current.scrollDepth = depth;
      setState((prev) => ({ ...prev, scrollDepth: depth }));
    }
  }, []);

  // Start reporting when readEventId becomes available.
  // IMPORTANT: Do NOT reset document metrics (totalPages, scrollDepth, pagesViewed)
  // because PdfViewer fires onDocumentLoad BEFORE the POST returns readEventId.
  // Wiping metrics here would lose all data the PDF viewer already reported.
  // Document metrics reset naturally when PdfViewer remounts on document change.
  useEffect(() => {
    if (!readEventId) return;

    // Only reset the session timer — preserve document metrics set by PdfViewer
    metricsRef.current.startTime = Date.now();

    const interval = setInterval(async () => {
      const m = metricsRef.current;
      if (m.startTime === 0) return;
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
            progressPercentage: Math.max(prev.progressPercentage, data.progress_percentage),
            canAcknowledge: prev.canAcknowledge || data.canAcknowledge,
            durationSeconds,
          }));
        } else {
          console.error(
            '[ReadingProgress] PATCH failed:',
            res.status,
            await res.text().catch(() => '')
          );
        }
      } catch (err) {
        console.error('[ReadingProgress] PATCH error:', err);
      }
    }, reportIntervalMs);

    return () => clearInterval(interval);
  }, [readEventId, reportIntervalMs]);

  // Reset everything when the viewer is closed (readEventId goes null)
  const prevReadEventId = useRef<string | null>(null);
  useEffect(() => {
    if (prevReadEventId.current && !readEventId) {
      // Viewer closed — full reset for next document
      metricsRef.current = {
        scrollDepth: 0,
        pagesViewedSet: new Set(),
        totalPages: null,
        lastPage: 0,
        startTime: 0,
      };
      setState(INITIAL_STATE); // eslint-disable-line react-hooks/set-state-in-effect
    }
    prevReadEventId.current = readEventId;
  }, [readEventId]);

  return {
    ...state,
    handleDocumentLoad,
    handlePageChange,
    handleScrollProgress,
  };
}

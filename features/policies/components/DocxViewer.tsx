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
    let cancelled = false;

    fetch(`/api/policies/${documentId}/html`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load document');
        return res.json();
      })
      .then((data: { html: string }) => {
        if (!cancelled) {
          setHtml(data.html);
          setIsLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const scrollDepth = Math.round(((el.scrollTop + el.clientHeight) / el.scrollHeight) * 100);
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
        <p className="text-text-primary text-sm font-medium">Preview unavailable</p>
        <p className="text-text-secondary mt-1 text-xs">
          This document format cannot be previewed. Please contact IT support.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="policy-docx-body mx-auto max-w-3xl overflow-auto px-4 py-4 sm:px-8 sm:py-6"
      onContextMenu={(e) => e.preventDefault()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

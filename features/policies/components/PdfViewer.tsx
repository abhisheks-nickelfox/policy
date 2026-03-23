'use client';

import { useCallback, useRef } from 'react';
import { Worker, Viewer } from '@react-pdf-viewer/core';
import { toolbarPlugin, type ToolbarSlot } from '@react-pdf-viewer/toolbar';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/toolbar/lib/styles/index.css';
import type { DocumentLoadEvent, PageChangeEvent } from '@react-pdf-viewer/core';

interface PdfViewerProps {
  documentId: string;
  onPageChange?: (currentPage: number) => void;
  onDocumentLoad?: (totalPages: number) => void;
  onScrollProgress?: (scrollDepth: number) => void;
}

export function PdfViewer({
  documentId,
  onPageChange,
  onDocumentLoad,
  onScrollProgress,
}: PdfViewerProps) {
  const toolbarPluginInstance = toolbarPlugin();
  const { renderDefaultToolbar, Toolbar } = toolbarPluginInstance;
  const totalPagesRef = useRef(0);
  const maxPageRef = useRef(0);

  const transform = (slot: ToolbarSlot) => ({
    ...slot,
    Download: () => <></>,
    DownloadMenuItem: () => <></>,
    Print: () => <></>,
    PrintMenuItem: () => <></>,
    Open: () => <></>,
    OpenMenuItem: () => <></>,
  });

  const handleDocumentLoad = useCallback(
    (e: DocumentLoadEvent) => {
      const numPages = e.doc.numPages;
      totalPagesRef.current = numPages;
      onDocumentLoad?.(numPages);
      // Count page 1 as viewed on load
      onPageChange?.(1);
      // Initial scroll depth: at page 1 of N
      maxPageRef.current = 1;
      onScrollProgress?.(Math.round((1 / numPages) * 100));
    },
    [onDocumentLoad, onPageChange, onScrollProgress]
  );

  const handlePageChange = useCallback(
    (e: PageChangeEvent) => {
      const page = e.currentPage + 1; // 0-indexed → 1-indexed
      onPageChange?.(page);

      // Derive scroll depth from furthest page reached
      if (page > maxPageRef.current) {
        maxPageRef.current = page;
        const total = totalPagesRef.current || 1;
        const depth = Math.round((page / total) * 100);
        onScrollProgress?.(depth);
      }
    },
    [onPageChange, onScrollProgress]
  );

  return (
    <div className="border-border h-full w-full overflow-hidden rounded-[var(--radius-md)] border">
      <Worker workerUrl="/pdf.worker.min.js">
        <div className="flex h-full flex-col">
          <div className="border-border bg-surface border-b px-1 py-0.5 sm:px-2 sm:py-1">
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

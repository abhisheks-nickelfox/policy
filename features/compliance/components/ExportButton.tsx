'use client';

import { Button } from '@/components/ui/Button';

interface ExportButtonProps {
  documentId?: string;
}

export function ExportButton({ documentId }: ExportButtonProps) {
  function handleExport() {
    const url = documentId
      ? `/api/admin/compliance/export?documentId=${documentId}`
      : '/api/admin/compliance/export';

    const link = document.createElement('a');
    link.href = url;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <Button variant="secondary" size="sm" onClick={handleExport}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      Export CSV
    </Button>
  );
}

'use client';

import { useState } from 'react';
import { useCompliance } from '@/features/policies/hooks/useCompliance';
import { ComplianceSummaryCards } from './ComplianceSummaryCards';
import { ComplianceFilters } from './ComplianceFilters';
import { ComplianceTable } from './ComplianceTable';
import { ExportButton } from './ExportButton';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export function ComplianceDashboard() {
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | undefined>();
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();

  const { data, isLoading, error } = useCompliance(selectedDocumentId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <p className="text-status-error py-8 text-center text-sm">
        Failed to load compliance data. Please try again.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <ComplianceSummaryCards
        summary={data.summary}
        selectedStatus={selectedStatus}
        onStatusClick={setSelectedStatus}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ComplianceFilters
          selectedDocumentId={selectedDocumentId}
          selectedStatus={selectedStatus}
          onDocumentChange={setSelectedDocumentId}
          onStatusChange={setSelectedStatus}
        />
        <ExportButton documentId={selectedDocumentId} />
      </div>

      <ComplianceTable rows={data.rows} statusFilter={selectedStatus} />
    </div>
  );
}

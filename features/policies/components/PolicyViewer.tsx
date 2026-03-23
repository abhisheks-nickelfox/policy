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
        {!isAcknowledged && <ProgressBar percentage={progressPercentage} />}

        <div className="flex-1 overflow-auto">
          {!canPreview ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-text-primary text-sm font-medium">Preview not available</p>
              <p className="text-text-secondary mt-1 text-xs">
                This file type ({currentPolicy.fileType}) cannot be previewed in the browser.
              </p>
            </div>
          ) : currentPolicy.fileType === 'pdf' ? (
            <PdfViewer
              documentId={openDocumentId}
              onDocumentLoad={handleDocumentLoad}
              onPageChange={handlePageChange}
              onScrollProgress={handleScrollProgress}
            />
          ) : (
            <DocxViewer documentId={openDocumentId} onScrollProgress={handleScrollProgress} />
          )}
        </div>

        <AcknowledgementBanner
          acknowledged={isAcknowledged}
          isLoading={isAcknowledging}
          canAcknowledge={canAcknowledge}
          progressPercentage={progressPercentage}
          onAcknowledge={handleAcknowledge}
          documentId={openDocumentId}
        />
      </div>
    </Modal>
  );
}

'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/Button';

interface AcknowledgementBannerProps {
  acknowledged: boolean;
  isLoading: boolean;
  canAcknowledge: boolean;
  progressPercentage: number;
  onAcknowledge: () => void;
  documentId?: string;
}

export function AcknowledgementBanner({
  acknowledged,
  isLoading,
  canAcknowledge,
  progressPercentage,
  onAcknowledge,
  documentId,
}: AcknowledgementBannerProps) {
  if (acknowledged) {
    return (
      <div className="border-border bg-accent-light flex items-center justify-between gap-3 border-t px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center gap-2.5">
          <div className="bg-status-read flex h-6 w-6 items-center justify-center rounded-[var(--radius-full)] text-white">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <span className="text-status-read text-sm font-medium">
            You have acknowledged this document
          </span>
        </div>
        {documentId && (
          <Link
            href={`/policies/certificate/${documentId}`}
            target="_blank"
            className="border-status-read/30 text-status-read flex shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border bg-white/60 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            View Certificate
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="border-border bg-surface flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
      <div className="flex items-center gap-2.5">
        {canAcknowledge ? (
          <>
            <div className="bg-status-read/10 text-status-read flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-full)]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="text-status-read text-xs font-medium sm:text-sm">
              Reading complete — you can now acknowledge.
            </p>
          </>
        ) : (
          <>
            <div className="bg-accent/10 text-accent flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-full)]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <p className="text-text-secondary text-xs sm:text-sm">
              Keep reading to unlock acknowledgement ({progressPercentage}% complete)
            </p>
          </>
        )}
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={onAcknowledge}
        isLoading={isLoading}
        disabled={!canAcknowledge || isLoading}
        className="w-full sm:w-auto"
      >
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
          <polyline points="20 6 9 17 4 12" />
        </svg>
        I have read this document
      </Button>
    </div>
  );
}

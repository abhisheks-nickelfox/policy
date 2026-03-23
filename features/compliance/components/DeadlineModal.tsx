'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface DeadlineModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentId: string;
  documentName: string;
  currentDeadline?: string | null;
}

export function DeadlineModal({
  isOpen,
  onClose,
  documentId,
  documentName,
  currentDeadline,
}: DeadlineModalProps) {
  const [deadline, setDeadline] = useState(currentDeadline ? currentDeadline.slice(0, 10) : '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    if (!deadline) return;
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/admin/deadlines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId,
          deadlineAt: new Date(deadline).toISOString(),
        }),
      });

      if (res.ok) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Set Deadline" size="sm">
      <div className="space-y-4">
        <p className="text-text-secondary text-sm">
          Set a compliance deadline for <strong>{documentName}</strong>. Employees who haven&apos;t
          completed reading will receive daily email reminders, with escalation to managers when the
          deadline is within 2 days.
        </p>

        <div>
          <label className="text-text-primary mb-1 block text-sm font-medium">Deadline Date</label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="border-border bg-surface text-text-primary w-full rounded-[var(--radius-md)] border px-3 py-2 text-sm"
            min={new Date().toISOString().slice(0, 10)}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={!deadline || isSubmitting}
          >
            Save Deadline
          </Button>
        </div>
      </div>
    </Modal>
  );
}

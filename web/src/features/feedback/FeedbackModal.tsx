import { useRef, useState } from 'react';
import type { FeedbackReason, FeedbackResponse } from '../../api/types';
import { CheckIcon, CloseIcon } from '../../components/Icons';
import { Modal } from '../../components/Modal';
import { copy } from '../../copy';
import type { SnapshotItem } from '../../domain/snapshot';

interface FeedbackModalProps {
  item: SnapshotItem;
  onSubmit: (
    item: SnapshotItem,
    response: FeedbackResponse,
    reason: FeedbackReason | null,
  ) => Promise<void>;
  onDismiss: (estimateId: string) => void;
}

const REASON_KEYS: readonly FeedbackReason[] = [
  'wrong_timing',
  'wrong_destination',
  'didnt_stop',
  'wasnt_waiting',
];

export function FeedbackModal({ item, onSubmit, onDismiss }: FeedbackModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const sentRef = useRef(false);

  const busLabel = item.bus_name ?? copy.unknownBus;
  const destLabel = copy.destinations[item.destination];

  const sendOnce = async (response: FeedbackResponse, reason: FeedbackReason | null) => {
    if (sentRef.current) return;
    sentRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(item, response, reason);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open title={copy.fbTitle} onClose={() => onDismiss(item.estimate_id)}>
      <p className="mt-1 text-center text-sm text-muted">
        {busLabel} · {destLabel}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void sendOnce('yes', null)}
          className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-control border-2 border-transparent bg-success-bg px-3 py-3 font-semibold text-primary transition-colors hover:border-success-text"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-success-text text-primary-contrast">
            <CheckIcon className="h-4 w-4" />
          </span>
          <span>{copy.yes}</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void sendOnce('no', null)}
          className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-control border-2 border-transparent bg-danger-bg px-3 py-3 font-semibold text-primary transition-colors hover:border-danger"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-danger text-primary-contrast">
            <CloseIcon className="h-4 w-4" />
          </span>
          <span>{copy.no}</span>
        </button>
      </div>

      <p className="mt-4 text-center text-sm font-semibold text-primary">
        {copy.fbIncorrect}
      </p>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {REASON_KEYS.map((reason) => (
          <button
            key={reason}
            type="button"
            disabled={submitting}
            onClick={() => void sendOnce('no', reason)}
            className="min-h-[44px] rounded-control border border-transparent bg-cell px-2.5 py-2 text-xs font-medium text-primary transition-colors hover:bg-soft-button"
          >
            {copy.reasons[reason]}
          </button>
        ))}
      </div>

      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={() => onDismiss(item.estimate_id)}
          className="min-h-[44px] px-4 text-sm font-medium text-muted hover:text-primary"
        >
          {copy.dismiss}
        </button>
      </div>
    </Modal>
  );
}

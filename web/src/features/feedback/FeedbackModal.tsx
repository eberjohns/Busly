import { useState } from 'react';
import type { FeedbackReason, FeedbackResponse } from '../../api/types';
import { CheckIcon, CloseIcon } from '../../components/Icons';
import { Modal } from '../../components/Modal';
import { copy } from '../../copy';
import type { SnapshotItem } from '../../domain/snapshot';

interface FeedbackModalProps {
  item: SnapshotItem | null;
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
  const [chosenResponse, setChosenResponse] = useState<FeedbackResponse | null>(null);
  const [chosenReason, setChosenReason] = useState<FeedbackReason | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!item) return null;

  const busLabel = item.bus_name ?? copy.unknownBus;
  const destLabel = copy.destinations[item.destination];

  const handleResponse = async (response: FeedbackResponse) => {
    setChosenResponse(response);
    setSubmitting(true);
    try {
      await onSubmit(item, response, chosenReason);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReason = async (reason: FeedbackReason) => {
    setChosenReason(reason);
    if (!chosenResponse) return;
    setSubmitting(true);
    try {
      await onSubmit(item, chosenResponse, reason);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setChosenResponse(null);
    setChosenReason(null);
    onDismiss(item.estimate_id);
  };

  return (
    <Modal open title={copy.fbTitle} onClose={handleClose}>
      <p className="mt-1 text-center text-sm text-muted">
        {busLabel} · {destLabel}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleResponse('yes')}
          aria-pressed={chosenResponse === 'yes'}
          className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-control border-2 bg-success-bg px-3 py-3 font-semibold text-primary transition-colors ${
            chosenResponse === 'yes' ? 'border-success-text' : 'border-transparent'
          }`}
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-success-text text-primary-contrast">
            <CheckIcon className="h-4 w-4" />
          </span>
          <span>{copy.yes}</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleResponse('no')}
          aria-pressed={chosenResponse === 'no'}
          className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-control border-2 bg-danger-bg px-3 py-3 font-semibold text-primary transition-colors ${
            chosenResponse === 'no' ? 'border-danger' : 'border-transparent'
          }`}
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
        {REASON_KEYS.map((reason) => {
          const active = chosenReason === reason;
          return (
            <button
              key={reason}
              type="button"
              disabled={submitting}
              onClick={() => void handleReason(reason)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-control border px-2.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border-accent-blue bg-select-bg font-semibold text-primary'
                  : 'border-transparent bg-cell text-primary hover:bg-soft-button'
              }`}
            >
              {copy.reasons[reason]}
            </button>
          );
        })}
      </div>

      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={handleClose}
          className="min-h-[44px] px-4 text-sm font-medium text-muted hover:text-primary"
        >
          {copy.dismiss}
        </button>
      </div>
    </Modal>
  );
}

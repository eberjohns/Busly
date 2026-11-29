import type { ReactNode } from 'react';
import { copy } from '../copy';
import { CloseIcon } from './Icons';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-card bg-surface p-5 shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.closeLabel}
          className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-pill text-muted hover:bg-cell hover:text-primary"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
        <h2
          id="modal-title"
          className="pr-9 text-center text-xl font-semibold text-primary"
        >
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

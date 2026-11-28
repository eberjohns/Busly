import type { ReactNode } from 'react';
import { copy } from '../copy';
import { CloseIcon } from './Icons';

interface SheetProps {
  open: boolean;
  title: string;
  onClose?: () => void;
  dismissible?: boolean;
  children: ReactNode;
}

export function Sheet({
  open,
  title,
  onClose,
  dismissible = true,
  children,
}: SheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-primary/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      onClick={dismissible ? onClose : undefined}
    >
      <div
        className="w-full max-w-md rounded-t-card bg-surface px-5 pb-6 pt-5 shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="sheet-title" className="text-xl font-semibold text-primary">
            {title}
          </h2>
          {dismissible && onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.closeLabel}
              className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-muted hover:bg-cell hover:text-primary"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}

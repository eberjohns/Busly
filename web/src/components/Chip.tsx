import type { ReactNode } from 'react';
import { copy } from '../copy';

export function Chip({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-pill bg-cell px-2.5 py-1 text-xs font-medium text-muted ${className}`}
    >
      {children}
    </span>
  );
}

export function OfflineChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill bg-soft-button px-2.5 py-1 text-xs font-semibold text-primary">
      <span className="h-2 w-2 rounded-full bg-muted" aria-hidden="true" />
      {copy.offline}
    </span>
  );
}

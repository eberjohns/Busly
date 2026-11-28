import type { DestinationSlug } from '../api/types';
import { copy } from '../copy';
import { formatMinutesLabel } from '../domain/time';
import { PencilIcon } from './Icons';

interface BusRowProps {
  busName: string | null;
  destination: DestinationSlug;
  minutes: number;
  dimmed?: boolean;
  onEdit: () => void;
}

export function BusRow({
  busName,
  destination,
  minutes,
  dimmed = false,
  onEdit,
}: BusRowProps) {
  const displayName = busName && busName.trim().length > 0 ? busName : copy.unknownBus;
  const destLabel = copy.destinations[destination];
  const timeLabel = formatMinutesLabel(minutes, copy);
  const isSoon = minutes <= 5;

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-control bg-surface px-3.5 py-2.5 shadow-card ${
        dimmed ? 'opacity-65' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-primary">{displayName}</p>
        <p className="truncate text-sm text-muted">{destLabel}</p>
      </div>
      <div className="flex items-center gap-1">
        <span
          className={`whitespace-nowrap text-base font-bold ${
            isSoon ? 'text-success-text' : 'text-primary'
          }`}
        >
          {timeLabel}
        </span>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${copy.editBusLabel}: ${displayName}`}
          className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-muted hover:bg-cell hover:text-primary"
        >
          <PencilIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

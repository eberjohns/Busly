import type { StopItem } from '../../api/types';
import { Sheet } from '../../components/Sheet';
import { CheckIcon, PinIcon } from '../../components/Icons';
import { copy } from '../../copy';

interface StopPickerSheetProps {
  open: boolean;
  stops: readonly StopItem[];
  selectedSlug: string | null;
  dismissible: boolean;
  onSelect: (slug: string) => void;
  onClose: () => void;
}

export function StopPickerSheet({
  open,
  stops,
  selectedSlug,
  dismissible,
  onSelect,
  onClose,
}: StopPickerSheetProps) {
  return (
    <Sheet
      open={open}
      title={copy.stopPickerTitle}
      dismissible={dismissible}
      onClose={onClose}
    >
      <ul className="space-y-2">
        {stops.map((stop) => {
          const isSelected = stop.slug === selectedSlug;
          return (
            <li key={stop.slug}>
              <button
                type="button"
                onClick={() => onSelect(stop.slug)}
                className={`flex min-h-[48px] w-full items-center justify-between rounded-control px-4 py-3 text-left text-base font-medium transition-colors ${
                  isSelected
                    ? 'border-2 border-accent-blue bg-select-bg font-semibold text-primary'
                    : 'border-2 border-transparent bg-cell text-primary hover:bg-soft-button'
                }`}
              >
                <span className="flex items-center gap-3">
                  <PinIcon
                    filled={isSelected}
                    className={`h-4 w-4 ${isSelected ? 'text-accent-blue' : 'text-muted'}`}
                  />
                  {stop.name}
                </span>
                {isSelected ? <CheckIcon className="h-4 w-4 text-accent-blue" /> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

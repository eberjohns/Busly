import { PinIcon } from './Icons';

interface ChoiceCellProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
}

export function ChoiceCell({ label, selected, onSelect }: ChoiceCellProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-control border-2 px-3 py-3 text-center transition-colors ${
        selected
          ? 'border-accent-blue bg-select-bg text-primary'
          : 'border-transparent bg-cell text-muted hover:text-primary'
      }`}
    >
      <PinIcon
        filled={selected}
        className={`h-5 w-5 ${selected ? 'text-accent-blue' : 'text-muted'}`}
      />
      <span className={`text-sm ${selected ? 'font-bold text-primary' : 'font-medium'}`}>
        {label}
      </span>
    </button>
  );
}

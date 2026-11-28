interface PillProps {
  label: string;
  selected: boolean;
  onClick: () => void;
}

export function Pill({ label, selected, onClick }: PillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-[44px] rounded-pill px-2.5 py-1 text-xs font-semibold transition-colors ${
        selected
          ? 'bg-success-text text-primary-contrast ring-1 ring-primary/20'
          : 'bg-cell text-muted hover:text-primary'
      }`}
    >
      {label}
    </button>
  );
}

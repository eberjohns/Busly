import { copy } from '../copy';

interface TileProps {
  title: string;
  timeText: string | null;
  accentColor: 'blue' | 'purple';
  dimmed?: boolean;
}

export function Tile({ title, timeText, accentColor, dimmed = false }: TileProps) {
  const hasEstimate = timeText !== null;
  const barColor = accentColor === 'blue' ? 'bg-accent-blue' : 'bg-accent-purple';

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-card bg-tile px-3 py-4 text-center shadow-card ${
        dimmed ? 'opacity-65' : ''
      }`}
    >
      <span className="text-sm font-medium text-muted">{title}</span>
      <span className="mt-1 text-[40px] font-bold leading-tight tracking-tight text-primary">
        {hasEstimate ? timeText : copy.noEstimate}
      </span>
      <div className="mt-2 h-1.5 w-16 overflow-hidden rounded-pill">
        {hasEstimate ? (
          <div className={`h-full w-full rounded-pill ${barColor}`} />
        ) : null}
      </div>
    </div>
  );
}

import { copy } from '../copy';

export function HomeSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label={copy.loadingLabel}>
      <div className="grid grid-cols-2 gap-3">
        <div className="h-28 animate-pulse rounded-card bg-tile" />
        <div className="h-28 animate-pulse rounded-card bg-tile" />
      </div>
      <div className="h-7 w-40 animate-pulse rounded-pill bg-cell" />
      <div className="space-y-2.5">
        <div className="h-16 animate-pulse rounded-control bg-surface" />
        <div className="h-16 animate-pulse rounded-control bg-surface" />
        <div className="h-16 animate-pulse rounded-control bg-surface" />
      </div>
    </div>
  );
}

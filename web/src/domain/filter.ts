import type { BusEstimate, DestinationSlug } from '../api/types';
import { getMinutesRemaining } from './time';

export type DestinationFilter = 'all' | DestinationSlug;

export interface VisibleBusRow {
  estimate_id: string;
  bus_name: string | null;
  destination: DestinationSlug;
  arrival_at: string;
  minutes: number;
}

/**
 * Filters out expired estimates, applies destination filter, and sorts earliest-first.
 */
export function selectVisibleBuses(
  buses: readonly BusEstimate[],
  filter: DestinationFilter,
  nowMs = Date.now(),
  serverOffsetMs = 0,
): VisibleBusRow[] {
  const rows: VisibleBusRow[] = [];

  for (const bus of buses) {
    if (filter !== 'all' && bus.destination !== filter) continue;
    const minutes = getMinutesRemaining(bus.arrival_at, nowMs, serverOffsetMs);
    if (minutes === null) continue;
    rows.push({
      estimate_id: bus.estimate_id,
      bus_name: bus.bus_name,
      destination: bus.destination,
      arrival_at: bus.arrival_at,
      minutes,
    });
  }

  rows.sort((a, b) => Date.parse(a.arrival_at) - Date.parse(b.arrival_at));
  return rows;
}

export const INITIAL_VISIBLE_ROWS = 3;

export function sliceVisibleBuses(
  rows: readonly VisibleBusRow[],
  expanded: boolean,
  limit = INITIAL_VISIBLE_ROWS,
): VisibleBusRow[] {
  if (expanded) return [...rows];
  return rows.slice(0, limit);
}

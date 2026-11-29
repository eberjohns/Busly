import type { BusEstimate, DestinationSlug, EstimatesResponse } from '../api/types';
import { computeServerOffsetMs, getMinutesRemaining } from './time';

export interface SnapshotItem {
  estimate_id: string;
  arrival_at: string;
  bus_name: string | null;
  destination: DestinationSlug;
}

export interface SessionSnapshot {
  session_id: string;
  items: SnapshotItem[];
}

export interface FeedbackEligibilityContext {
  nowMs: number;
  graceMinutes: number;
  isVisible: boolean;
  isActive: boolean;
  dismissedIds: ReadonlySet<string>;
  answeredIds: ReadonlySet<string>;
}

/**
 * Creates a page-session snapshot from the first successful estimates response.
 * Includes only items displayable at creation time (not expired) and deduplicates by estimate_id.
 */
export function createSessionSnapshot(
  sessionId: string,
  estimates: EstimatesResponse,
  nowMs = Date.now(),
): SessionSnapshot {
  const seen = new Set<string>();
  const items: SnapshotItem[] = [];
  const serverOffsetMs = computeServerOffsetMs(estimates.server_time, nowMs);

  const addBus = (bus: BusEstimate) => {
    if (seen.has(bus.estimate_id)) return;
    if (getMinutesRemaining(bus.arrival_at, nowMs, serverOffsetMs) === null) return;
    seen.add(bus.estimate_id);
    items.push({
      estimate_id: bus.estimate_id,
      arrival_at: bus.arrival_at,
      bus_name: bus.bus_name,
      destination: bus.destination,
    });
  };

  for (const bus of estimates.buses) {
    addBus(bus);
  }

  return { session_id: sessionId, items };
}

/**
 * Returns the next eligible snapshot item for a feedback prompt, or null.
 * Rules (docs/03-architecture.md):
 * - now > arrival_at + graceMinutes
 * - document is visible and page is active
 * - not dismissed in this session and not already answered
 * - one prompt at a time (earliest eligible)
 */
export function getNextEligibleFeedbackItem(
  snapshot: SessionSnapshot | null,
  ctx: FeedbackEligibilityContext,
): SnapshotItem | null {
  if (!snapshot) return null;
  if (!ctx.isVisible || !ctx.isActive) return null;

  const graceMs = ctx.graceMinutes * 60_000;
  const eligible = snapshot.items.filter((item) => {
    if (ctx.dismissedIds.has(item.estimate_id)) return false;
    if (ctx.answeredIds.has(item.estimate_id)) return false;
    const arrivalMs = Date.parse(item.arrival_at);
    if (Number.isNaN(arrivalMs)) return false;
    return ctx.nowMs > arrivalMs + graceMs;
  });

  if (eligible.length === 0) return null;
  eligible.sort((a, b) => Date.parse(a.arrival_at) - Date.parse(b.arrival_at));
  return eligible[0] ?? null;
}

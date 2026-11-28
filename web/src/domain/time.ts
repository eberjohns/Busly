/**
 * Pure time utilities for estimate countdowns and captured sighting times.
 * Minutes only ("4 min", "Now"); never seconds.
 */

export function computeServerOffsetMs(
  serverTimeIso: string,
  clientNowMs = Date.now(),
): number {
  const serverMs = Date.parse(serverTimeIso);
  if (Number.isNaN(serverMs)) return 0;
  return serverMs - clientNowMs;
}

/**
 * Returns rounded minutes remaining until `arrivalAtIso`, or `null` if expired/invalid.
 * Uses `nowMs + serverOffsetMs` to stay aligned with server time.
 */
export function getMinutesRemaining(
  arrivalAtIso: string,
  nowMs = Date.now(),
  serverOffsetMs = 0,
): number | null {
  const arrivalMs = Date.parse(arrivalAtIso);
  if (Number.isNaN(arrivalMs)) return null;

  const adjustedNowMs = nowMs + serverOffsetMs;
  const diffMs = arrivalMs - adjustedNowMs;

  // Past-expiry items are dropped; allow up to -30s grace only if rounding to 0 ("Now")
  // Anything strictly past -30s is considered expired.
  if (diffMs < -30_000) return null;

  const minutes = Math.round(diffMs / 60_000);
  return Math.max(0, minutes);
}

/**
 * Formats minutes remaining using copy strings ("Now" for < 1 min, else "{n} min").
 */
export function formatMinutesLabel(
  minutes: number,
  labels: { now: string; minutes: (n: number) => string },
): string {
  if (minutes < 1) return labels.now;
  return labels.minutes(minutes);
}

/**
 * Formats a Date as a short 12-hour clock chip, e.g. "08:12 AM".
 */
export function formatCapturedTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

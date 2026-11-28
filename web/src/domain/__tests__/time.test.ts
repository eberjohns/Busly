import { describe, expect, it } from 'vitest';
import { computeServerOffsetMs, formatMinutesLabel, getMinutesRemaining } from '../time';

describe('time domain helpers', () => {
  it('computes server offset in ms', () => {
    const clientNow = Date.parse('2026-11-28T08:00:00Z');
    const offset = computeServerOffsetMs('2026-11-28T08:01:00Z', clientNow);
    expect(offset).toBe(60_000);
  });

  it('returns 0 offset on invalid server time', () => {
    expect(computeServerOffsetMs('not-a-date', 1000)).toBe(0);
  });

  it('rounds minutes remaining using server offset', () => {
    const now = Date.parse('2026-11-28T08:00:00Z');
    const arrival = '2026-11-28T08:05:20Z'; // 5m 20s ahead
    expect(getMinutesRemaining(arrival, now, 0)).toBe(5);
    // If server clock is 1 minute ahead of client, remaining is 4m 20s -> 4
    expect(getMinutesRemaining(arrival, now, 60_000)).toBe(4);
  });

  it('returns 0 for under 30 seconds and null when expired', () => {
    const now = Date.parse('2026-11-28T08:00:00Z');
    expect(getMinutesRemaining('2026-11-28T08:00:20Z', now, 0)).toBe(0);
    expect(getMinutesRemaining('2026-11-28T07:59:45Z', now, 0)).toBe(0);
    expect(getMinutesRemaining('2026-11-28T07:59:00Z', now, 0)).toBeNull();
  });

  it('formats Now vs {n} min', () => {
    const labels = { now: 'Now', minutes: (n: number) => `${n} min` };
    expect(formatMinutesLabel(0, labels)).toBe('Now');
    expect(formatMinutesLabel(1, labels)).toBe('1 min');
    expect(formatMinutesLabel(4, labels)).toBe('4 min');
  });
});

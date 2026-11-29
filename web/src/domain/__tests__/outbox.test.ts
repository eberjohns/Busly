import { describe, expect, it } from 'vitest';
import {
  CACHE_MAX_AGE_MS,
  computeNextAttemptAt,
  isCacheFresh,
  isOutboxItemDue,
  shouldDropOutboxResult,
  type OutboxItem,
} from '../outbox';

describe('outbox domain helpers', () => {
  it('computes exponential backoff with jitter capped at 5 minutes', () => {
    const now = 1_000_000;
    // jitterFactor = 0.5 -> zero jitter
    expect(computeNextAttemptAt(1, now, 0.5)).toBe(now + 5_000);
    expect(computeNextAttemptAt(2, now, 0.5)).toBe(now + 10_000);
    expect(computeNextAttemptAt(3, now, 0.5)).toBe(now + 20_000);
    expect(computeNextAttemptAt(10, now, 0.5)).toBe(now + 300_000);

    // jitter bounds (+/- 20%)
    expect(computeNextAttemptAt(1, now, 0)).toBe(now + 4_000);
    expect(computeNextAttemptAt(1, now, 1)).toBe(now + 6_000);
  });

  it('drops only on invalid_payload (400)', () => {
    expect(shouldDropOutboxResult({ ok: false, code: 'invalid_payload' })).toBe(true);
    expect(shouldDropOutboxResult({ ok: false, code: 'server_error' })).toBe(false);
    expect(shouldDropOutboxResult({ ok: true })).toBe(false);
  });

  it('checks due timestamp and cache freshness (60 min)', () => {
    const item: OutboxItem = {
      client_uuid: 'u-1',
      type: 'feedback',
      payload: {
        client_uuid: 'u-1',
        installation_id: 'inst-1',
        session_id: 'sess-1',
        estimate_id: 'est-1',
        response: 'yes',
        reason: null,
      },
      created_at: '2026-11-29T08:00:00Z',
      attempts: 1,
      next_attempt_at: 2_000,
    };
    expect(isOutboxItemDue(item, 1_999)).toBe(false);
    expect(isOutboxItemDue(item, 2_000)).toBe(true);

    expect(isCacheFresh(1_000, 1_000 + CACHE_MAX_AGE_MS)).toBe(true);
    expect(isCacheFresh(1_000, 1_000 + CACHE_MAX_AGE_MS + 1)).toBe(false);
  });
});

import type {
  ApiResult,
  SubmitFeedbackPayload,
  SubmitObservationPayload,
} from '../api/types';

export const OUTBOX_MAX_ITEMS = 200;
export const CACHE_MAX_AGE_MS = 60 * 60_000; // 60 minutes placeholder
export const IMMEDIATE_SEND_TIMEOUT_MS = 3_000;

const BASE_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 5 * 60_000;

export type OutboxItem =
  | {
      client_uuid: string;
      type: 'observation';
      payload: SubmitObservationPayload;
      created_at: string;
      attempts: number;
      next_attempt_at: number;
    }
  | {
      client_uuid: string;
      type: 'feedback';
      payload: SubmitFeedbackPayload;
      created_at: string;
      attempts: number;
      next_attempt_at: number;
    };

/**
 * Exponential backoff with jitter (5 s base, capped at 5 min).
 */
export function computeNextAttemptAt(
  attempts: number,
  nowMs = Date.now(),
  jitterFactor = Math.random(),
): number {
  const exp = Math.min(
    MAX_BACKOFF_MS,
    BASE_BACKOFF_MS * Math.pow(2, Math.max(0, attempts - 1)),
  );
  // +/- 20% jitter
  const jitter = exp * 0.2 * (jitterFactor * 2 - 1);
  return Math.round(nowMs + Math.max(1_000, exp + jitter));
}

export function isOutboxItemDue(item: OutboxItem, nowMs = Date.now()): boolean {
  return item.next_attempt_at <= nowMs;
}

/**
 * Drop only on 400 / invalid_payload; retry on network errors and 5xx.
 */
export function shouldDropOutboxResult(result: ApiResult): boolean {
  return !result.ok && result.code === 'invalid_payload';
}

export function isCacheFresh(fetchedAtMs: number, nowMs = Date.now()): boolean {
  return nowMs - fetchedAtMs <= CACHE_MAX_AGE_MS;
}

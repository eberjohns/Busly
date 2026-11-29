import type {
  ApiResult,
  SubmitFeedbackPayload,
  SubmitObservationPayload,
} from '../api/types';
import {
  computeNextAttemptAt,
  IMMEDIATE_SEND_TIMEOUT_MS,
  isOutboxItemDue,
  OUTBOX_MAX_ITEMS,
  shouldDropOutboxResult,
  type OutboxItem,
} from '../domain/outbox';
import { getDb } from './db';
import { getPilotCodeAsync } from './pilot';

export const OUTBOX_SYNC_TAG = 'busly-outbox-sync';

export interface OutboxSender {
  submitObservation(payload: SubmitObservationPayload): Promise<ApiResult>;
  submitFeedback(payload: SubmitFeedbackPayload): Promise<ApiResult>;
}

export async function enqueueOutboxItem(item: OutboxItem): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('outbox', 'readwrite');
  const store = tx.objectStore('outbox');
  const existingCount = await store.count();

  if (existingCount >= OUTBOX_MAX_ITEMS) {
    const overflow = existingCount - OUTBOX_MAX_ITEMS + 1;
    let cursor = await store.index('by_created').openCursor();
    let deleted = 0;
    while (cursor && deleted < overflow) {
      await cursor.delete();
      deleted += 1;
      cursor = await cursor.continue();
    }
  }

  await store.put(item);
  await tx.done;
}

export async function getOutboxItem(clientUuid: string): Promise<OutboxItem | undefined> {
  const db = await getDb();
  return db.get('outbox', clientUuid);
}

export async function listOutboxItems(): Promise<OutboxItem[]> {
  const db = await getDb();
  return db.getAll('outbox');
}

async function sendItem(item: OutboxItem, sender: OutboxSender): Promise<ApiResult> {
  if (item.type === 'observation') {
    const pilotCode = item.payload.pilot_code ?? (await getPilotCodeAsync());
    return sender.submitObservation({
      ...item.payload,
      pilot_code: pilotCode,
    });
  }
  return sender.submitFeedback(item.payload);
}

export interface FlushSummary {
  sent: number;
  dropped: number;
  deferred: number;
}

let activeFlush: Promise<FlushSummary> | null = null;

export async function flushOutbox(
  sender: OutboxSender,
  nowMs = Date.now(),
): Promise<FlushSummary> {
  if (activeFlush) return activeFlush;

  activeFlush = (async () => {
    const db = await getDb();
    const items = await db.getAll('outbox');
    const summary: FlushSummary = { sent: 0, dropped: 0, deferred: 0 };

    for (const item of items) {
      if (!isOutboxItemDue(item, nowMs)) continue;

      try {
        const result = await sendItem(item, sender);
        if (result.ok) {
          await db.delete('outbox', item.client_uuid);
          summary.sent += 1;
        } else if (shouldDropOutboxResult(result)) {
          await db.delete('outbox', item.client_uuid);
          summary.dropped += 1;
        } else {
          const nextAttempts = item.attempts + 1;
          await db.put('outbox', {
            ...item,
            attempts: nextAttempts,
            next_attempt_at: computeNextAttemptAt(nextAttempts, nowMs),
          });
          summary.deferred += 1;
        }
      } catch {
        const nextAttempts = item.attempts + 1;
        await db.put('outbox', {
          ...item,
          attempts: nextAttempts,
          next_attempt_at: computeNextAttemptAt(nextAttempts, nowMs),
        });
        summary.deferred += 1;
      }
    }

    return summary;
  })();

  try {
    return await activeFlush;
  } finally {
    activeFlush = null;
  }
}

export async function requestBackgroundSync(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const syncReg = reg as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    if (syncReg.sync) {
      await syncReg.sync.register(OUTBOX_SYNC_TAG);
    }
  } catch {
    // Background Sync not supported or denied; page listeners will flush.
  }
}

export type SubmitOutcome = 'sent' | 'queued' | 'rejected';

/**
 * Enqueues an item in IndexedDB, then awaits one immediate send attempt
 * (with timeout). Returns 'sent' on success, 'rejected' on 400, else 'queued'.
 */
export async function submitWithOutbox(
  item: OutboxItem,
  sender: OutboxSender,
  timeoutMs = IMMEDIATE_SEND_TIMEOUT_MS,
): Promise<SubmitOutcome> {
  try {
    await enqueueOutboxItem(item);
  } catch {
    return 'rejected';
  }

  const attemptSend = async (): Promise<SubmitOutcome> => {
    try {
      const result = await sendItem(item, sender);
      const db = await getDb();
      if (result.ok) {
        await db.delete('outbox', item.client_uuid);
        return 'sent';
      }
      if (shouldDropOutboxResult(result)) {
        await db.delete('outbox', item.client_uuid);
        return 'rejected';
      }
      const nextAttempts = item.attempts + 1;
      await db.put('outbox', {
        ...item,
        attempts: nextAttempts,
        next_attempt_at: computeNextAttemptAt(nextAttempts),
      });
      return 'queued';
    } catch {
      return 'queued';
    }
  };

  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<SubmitOutcome>((resolve) => {
    timerId = globalThis.setTimeout(() => resolve('queued'), timeoutMs);
  });

  const outcome = await Promise.race([attemptSend(), timeoutPromise]);
  if (timerId !== undefined) globalThis.clearTimeout(timerId);

  if (outcome === 'queued') {
    void requestBackgroundSync();
  }

  return outcome;
}

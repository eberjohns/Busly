import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MockApi } from '../../api/mockApi';
import type { EstimatesResponse } from '../../api/types';
import { CACHE_MAX_AGE_MS, OUTBOX_MAX_ITEMS, type OutboxItem } from '../../domain/outbox';
import { getCachedEstimates, saveCachedEstimates } from '../cache';
import { getDb, resetDbForTests } from '../db';
import {
  enqueueOutboxItem,
  flushOutbox,
  getOutboxItem,
  listOutboxItems,
  submitWithOutbox,
} from '../outboxStore';
import { capturePilotCodeFromUrl } from '../pilot';
import { getAnsweredFeedbackIds, markFeedbackAnswered } from '../preferences';

function makeObsItem(id: string, createdAt = '2026-11-29T08:00:00Z'): OutboxItem {
  return {
    client_uuid: id,
    type: 'observation',
    payload: {
      client_uuid: id,
      installation_id: 'inst-1',
      kind: 'sighting',
      bus_name: 'KLM Travels',
      destination: 'vadakke',
      stop_slug: 'college-front-gate',
      observed_at: createdAt,
      already_on_bus: false,
      from_estimate_id: null,
      pilot_code: null,
    },
    created_at: createdAt,
    attempts: 0,
    next_attempt_at: 0,
  };
}

describe('outbox, cache, pilot, and answered persistence', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    const db = await getDb();
    await db.clear('outbox');
    await db.clear('cache');
    await db.clear('kv');
    await db.clear('feedback_answered');
  });

  it('deduplicates repeated sends with the same client_uuid in MockApi', async () => {
    const api = new MockApi(() => 'normal');
    const item = makeObsItem('same-uuid-1');

    await enqueueOutboxItem(item);
    await flushOutbox(api);

    // Re-enqueue same UUID (simulating duplicate retry after partial failure)
    await enqueueOutboxItem(item);
    await flushOutbox(api);

    expect(api.writtenObservations).toHaveLength(1);
    expect(await listOutboxItems()).toHaveLength(0);
  });

  it('survives reload and flushes when back online', async () => {
    const offlineApi = new MockApi(() => 'offline');
    const item = makeObsItem('offline-uuid-1');

    const outcome = await submitWithOutbox(item, offlineApi, 3_000);
    expect(outcome).toBe('queued');
    expect(await getOutboxItem('offline-uuid-1')).toBeDefined();

    // Simulate page reload by resetting cached IDB connection handle
    resetDbForTests();

    const onlineApi = new MockApi(() => 'normal');
    const summary = await flushOutbox(onlineApi, Date.now() + 60_000);
    expect(summary.sent).toBe(1);
    expect(onlineApi.writtenObservations).toHaveLength(1);
    expect(await listOutboxItems()).toHaveLength(0);
  });

  it('returns sent on immediate success and queued on timeout', async () => {
    const fastApi = new MockApi(() => 'normal');
    expect(await submitWithOutbox(makeObsItem('fast-1'), fastApi, 3_000)).toBe('sent');

    const slowSender = {
      submitObservation: () =>
        new Promise<{ ok: true }>((resolve) =>
          setTimeout(() => resolve({ ok: true }), 500),
        ),
      submitFeedback: vi.fn(),
    };
    const outcome = await submitWithOutbox(makeObsItem('slow-1'), slowSender, 20);
    expect(outcome).toBe('queued');
    expect(await getOutboxItem('slow-1')).toBeDefined();
  });

  it('caps outbox at 200 items by evicting the oldest', async () => {
    for (let i = 0; i < OUTBOX_MAX_ITEMS + 5; i += 1) {
      const ts = new Date(Date.parse('2026-11-29T08:00:00Z') + i * 1000).toISOString();
      await enqueueOutboxItem(makeObsItem(`item-${String(i).padStart(3, '0')}`, ts));
    }
    const items = await listOutboxItems();
    expect(items).toHaveLength(OUTBOX_MAX_ITEMS);
    expect(await getOutboxItem('item-000')).toBeUndefined();
    expect(await getOutboxItem('item-204')).toBeDefined();
  });

  it('strips ?pilot= while preserving other query params and hash, and attaches at send time', async () => {
    window.history.pushState({}, '', '/?foo=bar&pilot=secret-99&baz=1#top');
    capturePilotCodeFromUrl();

    expect(window.location.search).toBe('?foo=bar&baz=1');
    expect(window.location.hash).toBe('#top');

    const api = new MockApi(() => 'normal');
    await submitWithOutbox(makeObsItem('pilot-obs-1'), api, 3_000);

    expect(api.writtenObservations[0]?.pilot_code).toBe('secret-99');
  });

  it('expires cached estimates after 60 minutes and marks fresh cache fromCache', async () => {
    const sample: EstimatesResponse = {
      server_time: '2026-11-29T08:00:00Z',
      generated_at: '2026-11-29T08:00:00Z',
      tiles: { vadakke: null, shakthan: null },
      buses: [],
    };
    const fetchedAt = 1_000_000;
    await saveCachedEstimates('college-front-gate', sample, fetchedAt);

    const fresh = await getCachedEstimates('college-front-gate', fetchedAt + 60_000);
    expect(fresh?.fromCache).toBe(true);

    const expired = await getCachedEstimates(
      'college-front-gate',
      fetchedAt + CACHE_MAX_AGE_MS + 1,
    );
    expect(expired).toBeNull();
  });

  it('persists answered feedback ids across reloads', async () => {
    await markFeedbackAnswered('est-42');
    resetDbForTests();
    const ids = await getAnsweredFeedbackIds();
    expect(ids.has('est-42')).toBe(true);
  });

  it('returns rejected when saving to IndexedDB fails in submitWithOutbox', async () => {
    const db = await getDb();
    const txSpy = vi.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('QuotaExceededError');
    });
    const api = new MockApi(() => 'normal');

    const outcome = await submitWithOutbox(makeObsItem('idb-fail-1'), api, 3_000);
    expect(outcome).toBe('rejected');
    txSpy.mockRestore();
  });
});

import type { CatalogueResponse, EstimatesResponse } from '../api/types';
import { isCacheFresh } from '../domain/outbox';
import { getDb, type CachedEntry } from './db';

const estimatesKey = (stopSlug: string) => `estimates:${stopSlug}`;
const CATALOGUE_KEY = 'catalogue';

export async function saveCachedEstimates(
  stopSlug: string,
  data: EstimatesResponse,
  nowMs = Date.now(),
): Promise<void> {
  try {
    const db = await getDb();
    const entry: CachedEntry<EstimatesResponse> = {
      data,
      fetched_at: nowMs,
      server_time: data.server_time,
    };
    await db.put('cache', entry, estimatesKey(stopSlug));
  } catch {
    // Ignore cache write errors
  }
}

export async function getCachedEstimates(
  stopSlug: string,
  nowMs = Date.now(),
): Promise<EstimatesResponse | null> {
  try {
    const db = await getDb();
    const entry = (await db.get('cache', estimatesKey(stopSlug))) as
      CachedEntry<EstimatesResponse> | undefined;
    if (!entry) return null;
    if (!isCacheFresh(entry.fetched_at, nowMs)) return null;
    return {
      ...entry.data,
      fromCache: true,
      fetched_at: entry.fetched_at,
    };
  } catch {
    return null;
  }
}

export async function saveCachedCatalogue(
  data: CatalogueResponse,
  nowMs = Date.now(),
): Promise<void> {
  try {
    const db = await getDb();
    const entry: CachedEntry<CatalogueResponse> = {
      data,
      fetched_at: nowMs,
      server_time: new Date(nowMs).toISOString(),
    };
    await db.put('cache', entry, CATALOGUE_KEY);
  } catch {
    // Ignore cache write errors
  }
}

export async function getCachedCatalogue(
  nowMs = Date.now(),
): Promise<CatalogueResponse | null> {
  try {
    const db = await getDb();
    const entry = (await db.get('cache', CATALOGUE_KEY)) as
      CachedEntry<CatalogueResponse> | undefined;
    if (!entry) return null;
    if (!isCacheFresh(entry.fetched_at, nowMs)) return null;
    return entry.data;
  } catch {
    return null;
  }
}

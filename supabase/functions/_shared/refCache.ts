import type { SupabaseClient } from '@supabase/supabase-js';
import { logDbError } from './supabaseAdmin.ts';

const CACHE_TTL_MS = 60_000;

interface RefCacheEntry<T> {
  value: T;
  expiresAt: number;
}

let destCache: RefCacheEntry<Map<string, number>> | null = null;
let stopCache: RefCacheEntry<Map<string, number>> | null = null;
let configCache: RefCacheEntry<Map<string, number>> | null = null;

export async function getDestinationsMap(
  supabase: SupabaseClient,
  fn: string,
  nowMs = Date.now(),
): Promise<Map<string, number>> {
  if (destCache && nowMs < destCache.expiresAt) {
    return destCache.value;
  }
  const { data, error, status } = await supabase.from('destinations').select('id, slug');
  if (error) {
    logDbError(fn, 'load_destinations', error, status);
    throw new Error('load_destinations_failed');
  }
  const map = new Map<string, number>();
  for (const row of data ?? []) {
    map.set(String(row.slug), Number(row.id));
  }
  destCache = { value: map, expiresAt: nowMs + CACHE_TTL_MS };
  return map;
}

export async function getActiveStopsMap(
  supabase: SupabaseClient,
  fn: string,
  nowMs = Date.now(),
): Promise<Map<string, number>> {
  if (stopCache && nowMs < stopCache.expiresAt) {
    return stopCache.value;
  }
  const { data, error, status } = await supabase
    .from('stops')
    .select('id, slug')
    .eq('active', true);
  if (error) {
    logDbError(fn, 'load_stops', error, status);
    throw new Error('load_stops_failed');
  }
  const map = new Map<string, number>();
  for (const row of data ?? []) {
    map.set(String(row.slug), Number(row.id));
  }
  stopCache = { value: map, expiresAt: nowMs + CACHE_TTL_MS };
  return map;
}

export async function getConfigMap(
  supabase: SupabaseClient,
  fn: string,
  nowMs = Date.now(),
): Promise<Map<string, number>> {
  if (configCache && nowMs < configCache.expiresAt) {
    return configCache.value;
  }
  const { data, error, status } = await supabase
    .from('estimation_config')
    .select('key, value');
  if (error) {
    logDbError(fn, 'load_config', error, status);
    throw new Error('load_config_failed');
  }
  const map = new Map<string, number>();
  for (const row of data ?? []) {
    const num = Number(row.value);
    if (Number.isFinite(num)) {
      map.set(String(row.key), num);
    }
  }
  configCache = { value: map, expiresAt: nowMs + CACHE_TTL_MS };
  return map;
}

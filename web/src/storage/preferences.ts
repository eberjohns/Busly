import { getDb } from './db';
import { uuid } from './uuid';

const PREFERRED_STOP_KEY = 'busly:preferred_stop';
const INSTALLATION_ID_KEY = 'busly:installation_id';

export function getPreferredStop(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(PREFERRED_STOP_KEY);
  } catch {
    return null;
  }
}

export function setPreferredStop(slug: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PREFERRED_STOP_KEY, slug);
    }
  } catch {
    // Ignore storage errors
  }
  void getDb()
    .then((db) => db.put('kv', slug, PREFERRED_STOP_KEY))
    .catch(() => {});
}

export function getOrCreateInstallationId(): string {
  try {
    if (typeof window !== 'undefined') {
      const existing = window.localStorage.getItem(INSTALLATION_ID_KEY);
      if (existing) return existing;
      const created = uuid();
      window.localStorage.setItem(INSTALLATION_ID_KEY, created);
      void getDb()
        .then((db) => db.put('kv', created, INSTALLATION_ID_KEY))
        .catch(() => {});
      return created;
    }
  } catch {
    // Ignore storage errors
  }
  return uuid();
}

export async function hydratePreferencesFromIdb(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const db = await getDb();
    if (!window.localStorage.getItem(INSTALLATION_ID_KEY)) {
      const idbId = await db.get('kv', INSTALLATION_ID_KEY);
      if (idbId) {
        window.localStorage.setItem(INSTALLATION_ID_KEY, idbId);
      } else {
        const created = uuid();
        window.localStorage.setItem(INSTALLATION_ID_KEY, created);
        await db.put('kv', created, INSTALLATION_ID_KEY);
      }
    }
    if (!window.localStorage.getItem(PREFERRED_STOP_KEY)) {
      const idbStop = await db.get('kv', PREFERRED_STOP_KEY);
      if (idbStop) {
        window.localStorage.setItem(PREFERRED_STOP_KEY, idbStop);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export async function getAnsweredFeedbackIds(): Promise<Set<string>> {
  try {
    const db = await getDb();
    const keys = await db.getAllKeys('feedback_answered');
    return new Set(keys);
  } catch {
    return new Set();
  }
}

export async function markFeedbackAnswered(
  estimateId: string,
  nowMs = Date.now(),
): Promise<void> {
  try {
    const db = await getDb();
    await db.put('feedback_answered', nowMs, estimateId);
  } catch {
    // Ignore storage errors
  }
}

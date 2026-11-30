import { getDb } from './db';

const PILOT_CODE_KEY = 'busly:pilot_code';

export function getPilotCode(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const val = window.localStorage.getItem(PILOT_CODE_KEY);
    return val && val.trim().length > 0 ? val : null;
  } catch {
    return null;
  }
}

export async function getPilotCodeAsync(): Promise<string | null> {
  const local = getPilotCode();
  if (local) return local;
  try {
    const db = await getDb();
    const stored = await db.get('kv', PILOT_CODE_KEY);
    return stored && stored.trim().length > 0 ? stored : null;
  } catch {
    return null;
  }
}

export function setPilotCode(code: string): void {
  const trimmed = code.trim();
  if (!trimmed) return;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PILOT_CODE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
  void getDb()
    .then((db) => db.put('kv', trimmed, PILOT_CODE_KEY))
    .catch(() => {});
}

/**
 * Reads `?pilot=<code>` on load, stores it locally, and strips `pilot`
 * from the URL while preserving all other query params and the hash.
 */
export function capturePilotCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('pilot');
    if (code === null) return;

    if (code.trim().length > 0) {
      setPilotCode(code);
    }

    url.searchParams.delete('pilot');
    const search = url.searchParams.toString();
    const nextUrl = `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  } catch {
    // Ignore URL errors
  }
}

import { uuid } from './uuid';

const PREFERRED_STOP_KEY = 'busly:preferred_stop';
const INSTALLATION_ID_KEY = 'busly:installation_id';

export function getPreferredStop(): string | null {
  try {
    return window.localStorage.getItem(PREFERRED_STOP_KEY);
  } catch {
    return null;
  }
}

export function setPreferredStop(slug: string): void {
  try {
    window.localStorage.setItem(PREFERRED_STOP_KEY, slug);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getOrCreateInstallationId(): string {
  try {
    const existing = window.localStorage.getItem(INSTALLATION_ID_KEY);
    if (existing) return existing;
    const created = uuid();
    window.localStorage.setItem(INSTALLATION_ID_KEY, created);
    return created;
  } catch {
    return uuid();
  }
}

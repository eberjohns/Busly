import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { apiClient } from './api/client';
import { flushOutbox, OUTBOX_SYNC_TAG } from './storage/outboxStore';

interface PrecacheEntry {
  url: string;
  revision: string | null;
}

interface SyncEventLike extends Event {
  tag: string;
  waitUntil: (promise: Promise<unknown>) => void;
}

declare global {
  interface Window {
    __WB_MANIFEST: Array<PrecacheEntry | string>;
    skipWaiting?: () => Promise<void>;
  }
}

const swGlobal = globalThis as unknown as {
  skipWaiting?: () => Promise<void>;
  addEventListener: (type: string, listener: (event: Event) => void) => void;
};

if (typeof swGlobal.skipWaiting === 'function') {
  void swGlobal.skipWaiting();
}
clientsClaim();

cleanupOutdatedCaches();
// App shell only — API responses are cached in IndexedDB, never in the SW.
precacheAndRoute(self.__WB_MANIFEST);

swGlobal.addEventListener('sync', (event) => {
  const syncEvent = event as SyncEventLike;
  if (syncEvent.tag === OUTBOX_SYNC_TAG) {
    syncEvent.waitUntil(flushOutbox(apiClient));
  }
});

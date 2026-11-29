import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { apiClient } from './api/client';
import { flushOutbox, listOutboxItems, OUTBOX_SYNC_TAG } from './storage/outboxStore';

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

// Serve precached /index.html for SPA navigations offline (exclude /api and file extensions).
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//, /\/[^/?]+\.[^/]+$/],
  }),
);

swGlobal.addEventListener('sync', (event) => {
  const syncEvent = event as SyncEventLike;
  if (syncEvent.tag === OUTBOX_SYNC_TAG) {
    syncEvent.waitUntil(
      (async () => {
        await flushOutbox(apiClient);
        const remaining = await listOutboxItems();
        if (remaining.length > 0) {
          throw new Error('Outbox still has pending items');
        }
      })(),
    );
  }
});

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CatalogueResponse, EstimatesResponse } from '../api/types';
import type { OutboxItem } from '../domain/outbox';

export interface CachedEntry<T> {
  data: T;
  fetched_at: number;
  server_time: string;
}

interface BuslyDbSchema extends DBSchema {
  kv: {
    key: string;
    value: string;
  };
  outbox: {
    key: string;
    value: OutboxItem;
    indexes: { by_created: string };
  };
  cache: {
    key: string;
    value: CachedEntry<EstimatesResponse | CatalogueResponse>;
  };
  feedback_answered: {
    key: string;
    value: number;
  };
}

const DB_NAME = 'busly-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<BuslyDbSchema>> | null = null;

export function getDb(): Promise<IDBPDatabase<BuslyDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<BuslyDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
        if (!db.objectStoreNames.contains('outbox')) {
          const store = db.createObjectStore('outbox', { keyPath: 'client_uuid' });
          store.createIndex('by_created', 'created_at');
        }
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache');
        }
        if (!db.objectStoreNames.contains('feedback_answered')) {
          db.createObjectStore('feedback_answered');
        }
      },
    });
  }
  return dbPromise;
}

export function resetDbForTests(): void {
  dbPromise = null;
}

import { webKeyManager } from '../security/webKeyManager';

export type WebStoreName = 'daily_symptom_logs' | 'medications' | 'medication_logs';

const DB_NAME = 'rcu_tracker_web_v1';
const DB_VERSION = 1;
const STORE_NAMES: WebStoreName[] = [
  'daily_symptom_logs',
  'medications',
  'medication_logs',
];

interface StoredEnvelope {
  id: string;
  payload: string;
}

export interface KeyManagerLike {
  encryptString(plaintext: string): Promise<string>;
  decryptString(payload: string): Promise<string>;
}

export interface WebKvBackend {
  put(store: WebStoreName, item: StoredEnvelope): Promise<void>;
  get(store: WebStoreName, id: string): Promise<StoredEnvelope | null>;
  getAll(store: WebStoreName): Promise<StoredEnvelope[]>;
  delete(store: WebStoreName, id: string): Promise<void>;
  clear(store: WebStoreName): Promise<void>;
  deleteDatabase(): Promise<void>;
}

function createIndexedDbBackend(): WebKvBackend {
  let dbPromise: Promise<IDBDatabase> | null = null;

  function openDb(): Promise<IDBDatabase> {
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
    }
    if (!dbPromise) {
      dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const database = request.result;
          for (const storeName of STORE_NAMES) {
            if (!database.objectStoreNames.contains(storeName)) {
              database.createObjectStore(storeName, { keyPath: 'id' });
            }
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
          dbPromise = null;
          reject(request.error ?? new Error('Failed to open IndexedDB.'));
        };
      });
    }
    return dbPromise;
  }

  async function withStore<T>(
    storeName: WebStoreName,
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const database = await openDb();
    return new Promise<T>((resolve, reject) => {
      const tx = database.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB operation failed.'));
    });
  }

  return {
    async put(store, item) {
      await withStore(store, 'readwrite', (s) => s.put(item));
    },
    async get(store, id) {
      const result = await withStore<StoredEnvelope | undefined>(store, 'readonly', (s) => s.get(id));
      return result ?? null;
    },
    async getAll(store) {
      const result = await withStore<StoredEnvelope[]>(store, 'readonly', (s) => s.getAll());
      return result ?? [];
    },
    async delete(store, id) {
      await withStore(store, 'readwrite', (s) => s.delete(id));
    },
    async clear(store) {
      await withStore(store, 'readwrite', (s) => s.clear());
    },
    async deleteDatabase() {
      if (dbPromise) {
        try {
          const database = await dbPromise;
          database.close();
        } catch {
          // Ignore close errors
        }
        dbPromise = null;
      }
      if (typeof indexedDB === 'undefined') return;
      await new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    },
  };
}

export function createWebCryptoStorage(
  keyManager: KeyManagerLike = webKeyManager,
  backend: WebKvBackend = createIndexedDbBackend()
) {
  return {
    async putRecord<T extends { id: string }>(store: WebStoreName, record: T): Promise<void> {
      const serialized = JSON.stringify(record);
      const payload = await keyManager.encryptString(serialized);
      await backend.put(store, { id: record.id, payload });
    },

    async getRecord<T>(store: WebStoreName, id: string): Promise<T | null> {
      const envelope = await backend.get(store, id);
      if (!envelope) return null;
      const plaintext = await keyManager.decryptString(envelope.payload);
      return JSON.parse(plaintext) as T;
    },

    async getAllRecords<T>(store: WebStoreName): Promise<T[]> {
      const envelopes = await backend.getAll(store);
      const results: T[] = [];
      for (const envelope of envelopes) {
        const plaintext = await keyManager.decryptString(envelope.payload);
        results.push(JSON.parse(plaintext) as T);
      }
      return results;
    },

    async deleteRecord(store: WebStoreName, id: string): Promise<void> {
      await backend.delete(store, id);
    },

    async clearStore(store: WebStoreName): Promise<void> {
      await backend.clear(store);
    },

    async clearAllStores(): Promise<void> {
      for (const store of STORE_NAMES) {
        await backend.clear(store);
      }
      await backend.deleteDatabase();
    },

    async requestPersistentStorage(): Promise<boolean> {
      if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
        return false;
      }
      try {
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    },

    async isLikelyEphemeralStorage(): Promise<boolean> {
      if (typeof navigator === 'undefined' || !navigator.storage) {
        return false;
      }
      try {
        if (navigator.storage.persisted) {
          const persisted = await navigator.storage.persisted();
          if (persisted) return false;
        }
        if (navigator.storage.estimate) {
          const estimate = await navigator.storage.estimate();
          // Heuristic: browsers often cap incognito/private IndexedDB quota below 120MB
          if (typeof estimate.quota === 'number' && estimate.quota > 0 && estimate.quota < 120 * 1024 * 1024) {
            return true;
          }
        }
        return false;
      } catch {
        return false;
      }
    },
  };
}

export const webCryptoStorage = createWebCryptoStorage();

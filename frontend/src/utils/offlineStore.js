const DB_NAME = 'tpl_offline_db';
const DB_VERSION = 1;
const CACHE_STORE = 'cache';
const QUEUE_STORE = 'sync_queue';
const FALLBACK_CACHE_KEY = 'tpl_offline_cache_fallback';
const FALLBACK_QUEUE_KEY = 'tpl_offline_queue_fallback';

function emitQueueChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tpl-offline-queue-changed'));
  }
}

function hasIndexedDB() {
  return typeof indexedDB !== 'undefined';
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readFallbackJson(storageKey, fallbackVal) {
  try {
    if (typeof localStorage === 'undefined') return fallbackVal;
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : fallbackVal;
  } catch {
    return fallbackVal;
  }
}

function writeFallbackJson(storageKey, val) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(storageKey, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

export const offlineStore = {
  async getCache(key) {
    if (!hasIndexedDB()) {
      const map = readFallbackJson(FALLBACK_CACHE_KEY, {});
      return map[key]?.value ?? null;
    }
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(CACHE_STORE, 'readonly');
        const store = tx.objectStore(CACHE_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result?.value ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      const map = readFallbackJson(FALLBACK_CACHE_KEY, {});
      return map[key]?.value ?? null;
    }
  },

  async setCache(key, value) {
    const record = { key, value, updatedAt: Date.now() };
    if (!hasIndexedDB()) {
      const map = readFallbackJson(FALLBACK_CACHE_KEY, {});
      map[key] = record;
      writeFallbackJson(FALLBACK_CACHE_KEY, map);
      return;
    }
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(CACHE_STORE, 'readwrite');
        tx.objectStore(CACHE_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const map = readFallbackJson(FALLBACK_CACHE_KEY, {});
      map[key] = record;
      writeFallbackJson(FALLBACK_CACHE_KEY, map);
    }
  },

  async getQueue() {
    if (!hasIndexedDB()) {
      return readFallbackJson(FALLBACK_QUEUE_KEY, []);
    }
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(QUEUE_STORE, 'readonly');
        const req = tx.objectStore(QUEUE_STORE).getAll();
        req.onsuccess = () => {
          const items = (req.result || []).sort((a, b) => a.id - b.id);
          resolve(items);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return readFallbackJson(FALLBACK_QUEUE_KEY, []);
    }
  },

  async enqueueAction(action) {
    const item = {
      ...action,
      createdAt: new Date().toISOString(),
    };
    if (!hasIndexedDB()) {
      const list = readFallbackJson(FALLBACK_QUEUE_KEY, []);
      item.id = Date.now() + Math.random();
      list.push(item);
      writeFallbackJson(FALLBACK_QUEUE_KEY, list);
      emitQueueChanged();
      return item;
    }
    try {
      const db = await openDb();
      const id = await new Promise((resolve, reject) => {
        const tx = db.transaction(QUEUE_STORE, 'readwrite');
        const req = tx.objectStore(QUEUE_STORE).add(item);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      emitQueueChanged();
      return { ...item, id };
    } catch {
      const list = readFallbackJson(FALLBACK_QUEUE_KEY, []);
      item.id = Date.now() + Math.random();
      list.push(item);
      writeFallbackJson(FALLBACK_QUEUE_KEY, list);
      emitQueueChanged();
      return item;
    }
  },

  async removeQueueItem(id) {
    if (!hasIndexedDB()) {
      const list = readFallbackJson(FALLBACK_QUEUE_KEY, []).filter((x) => x.id !== id);
      writeFallbackJson(FALLBACK_QUEUE_KEY, list);
      emitQueueChanged();
      return;
    }
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(QUEUE_STORE, 'readwrite');
        tx.objectStore(QUEUE_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      emitQueueChanged();
    } catch {
      const list = readFallbackJson(FALLBACK_QUEUE_KEY, []).filter((x) => x.id !== id);
      writeFallbackJson(FALLBACK_QUEUE_KEY, list);
      emitQueueChanged();
    }
  },

  async clearQueue() {
    if (!hasIndexedDB()) {
      writeFallbackJson(FALLBACK_QUEUE_KEY, []);
      emitQueueChanged();
      return;
    }
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(QUEUE_STORE, 'readwrite');
        tx.objectStore(QUEUE_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      emitQueueChanged();
    } catch {
      writeFallbackJson(FALLBACK_QUEUE_KEY, []);
      emitQueueChanged();
    }
  },
};

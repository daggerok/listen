/// <reference lib="esnext" />
// IndexedDB listen-db v1 behind the LibraryStore port (plan section 8). Every name is here and starts with listen:
// listen-meta holds the small records of the list, listen-docs the texts. Thin on purpose: the rules are in
// library.ts and tested there; null when the browser refuses IndexedDB (the app then keeps documents in memory)
import type { Extracted } from '../doc/model';
import type { DocMeta, LibraryStore } from './library';

export const DB_NAME = 'listen-db';
export const DB_VERSION = 1;
export const META = 'listen-meta';
export const DOCS = 'listen-docs';

const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
const committed = (tx: IDBTransaction): Promise<void> => new Promise((ok, fail) => { tx.oncomplete = () => ok(); tx.onerror = () => fail(tx.error); tx.onabort = () => fail(tx.error); });

export async function idbStore(): Promise<LibraryStore | null> {
  if (typeof globalThis.indexedDB === 'undefined') return null;
  let db: IDBDatabase;
  try {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(META)) d.createObjectStore(META, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(DOCS)) d.createObjectStore(DOCS);
    };
    db = await done(req);
  } catch {
    return null;
  }
  return {
    list: async () => (await done(db.transaction(META).objectStore(META).getAll())) as DocMeta[],
    getDoc: async (id) => ((await done(db.transaction(DOCS).objectStore(DOCS).get(id))) as Extracted | undefined) ?? null,
    async put(meta, doc) {
      const tx = db.transaction([META, DOCS], 'readwrite');
      tx.objectStore(DOCS).put(doc, meta.id);
      tx.objectStore(META).put(meta);
      await committed(tx);
    },
    async putMeta(meta) {
      const tx = db.transaction(META, 'readwrite');
      tx.objectStore(META).put(meta);
      await committed(tx);
    },
    async remove(id) {
      const tx = db.transaction([META, DOCS], 'readwrite');
      tx.objectStore(META).delete(id);
      tx.objectStore(DOCS).delete(id);
      await committed(tx);
    },
  };
}

export type StorageInfo = { used: number; quota: number; persisted: boolean };

/** What this site uses of the browser's space, and whether the browser promised to keep it */
export async function storageInfo(): Promise<StorageInfo | null> {
  const s = globalThis.navigator?.storage;
  if (!s?.estimate) return null;
  try {
    const e = await s.estimate();
    const persisted = s.persisted ? await s.persisted() : false;
    return { used: e.usage ?? 0, quota: e.quota ?? 0, persisted };
  } catch {
    return null;
  }
}

/** Asks the browser to keep the library when space runs low (Chrome decides silently, Firefox may ask) */
export async function askToKeep(): Promise<boolean> {
  try { return (await globalThis.navigator?.storage?.persist?.()) ?? false; } catch { return false; }
}

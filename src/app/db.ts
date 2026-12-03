/// <reference lib="esnext" />
// IndexedDB listen-db v1 behind the LibraryStore port (plan section 8). Every name is here and starts with listen:
// listen-meta holds the small records of the list, listen-docs the texts, listen-translations (v2) the machine
// translations by `<doc id>:<pair>`. Thin on purpose: the rules are in
// library.ts and tested there; null when the browser refuses IndexedDB (the app then keeps documents in memory)
import type { Extracted } from '../doc/model';
import type { DocMeta, LibraryStore } from './library';
import { readStored } from './translation';

export const DB_NAME = 'listen-db';
export const DB_VERSION = 2;
export const META = 'listen-meta';
export const DOCS = 'listen-docs';
export const TRANSLATIONS = 'listen-translations';

const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
const committed = (tx: IDBTransaction): Promise<void> => new Promise((ok, fail) => { tx.oncomplete = () => ok(); tx.onerror = () => fail(tx.error); tx.onabort = () => fail(tx.error); });

/** Signals of other tabs: blocked = an older Listen in another tab keeps the database at its old version, so this
 * one waits (it goes on by itself once that tab is closed or reloaded); replaced = a newer Listen in another tab
 * upgrades the database, so this tab lets go of it and can no longer save */
export type DbEvents = { blocked?: () => void; replaced?: () => void };

export async function idbStore(events: DbEvents = {}): Promise<LibraryStore | null> {
  if (typeof globalThis.indexedDB === 'undefined') return null;
  let db: IDBDatabase;
  try {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(META)) d.createObjectStore(META, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(DOCS)) d.createObjectStore(DOCS);
      if (!d.objectStoreNames.contains(TRANSLATIONS)) d.createObjectStore(TRANSLATIONS);
    };
    req.onblocked = () => events.blocked?.();
    db = await done(req);
    db.onversionchange = () => { db.close(); events.replaced?.(); };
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
      const tx = db.transaction([META, DOCS, TRANSLATIONS], 'readwrite');
      tx.objectStore(META).delete(id);
      tx.objectStore(DOCS).delete(id);
      // every direction: keys `${id}:en-ru` and `${id}:ru-en` (':' sorts before ';')
      tx.objectStore(TRANSLATIONS).delete(IDBKeyRange.bound(`${id}:`, `${id};`, false, true));
      await committed(tx);
    },
    getTexts: async (key) => { const v: unknown = await done(db.transaction(TRANSLATIONS).objectStore(TRANSLATIONS).get(key)); return v == null ? null : readStored(v); },
    async putTexts(key, texts) {
      const tx = db.transaction(TRANSLATIONS, 'readwrite');
      tx.objectStore(TRANSLATIONS).put(texts, key);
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

/// <reference lib="esnext" />
// The library of documents (plan section 7, PR 2): rules only. A document is kept twice: its full text (blocks,
// chapters) and a small record for the list (title, sizes, position, progress, chapter switches), so the position
// written on every sentence stays small. The store is a port: IndexedDB in the browser (src/app/db.ts), memory in
// tests and where IndexedDB is refused (a private window), like the speech port
import type { Extracted, Lang } from '../doc/model';
import type { Pos } from './reading';
import { readStored, type StoredTexts } from './translation';
import type { BookWords } from './words/model';

export type DocMeta = {
  id: string;
  title: string;
  lang: Lang;
  type: Extracted['type'];
  pages?: number;
  size: number; // bytes of the stored text
  addedAt: number;
  openedAt: number;
  pos: Pos | null;
  progress: number; // 0..1
  skips: Record<number, boolean>; // the listener's own chapter switches, by chapter index
  translated?: boolean; // the listener reads the machine translation (pos is then a place in it)
  words?: BookWords; // the book's words for its translation (src/app/words): ready sets switched on, own entries
};

export type LibraryStore = {
  list(): Promise<DocMeta[]>;
  getDoc(id: string): Promise<Extracted | null>;
  put(meta: DocMeta, doc: Extracted): Promise<void>;
  putMeta(meta: DocMeta): Promise<void>;
  /** remove() drops the document's translations too */
  remove(id: string): Promise<void>;
  getTexts(key: string): Promise<StoredTexts | null>;
  putTexts(key: string, texts: StoredTexts): Promise<void>;
};

/** The open document, kept between visits (the text itself is in the store) */
export const CURRENT_KEY = 'listen-current';
type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function currentId(storage: KV | undefined): string | null {
  try { return storage?.getItem(CURRENT_KEY) ?? null; } catch { return null; }
}

export function setCurrentId(storage: KV | undefined, id: string | null): void {
  try { if (id) storage?.setItem(CURRENT_KEY, id); else storage?.removeItem(CURRENT_KEY); } catch { /* this visit only */ }
}

/** The same text opened again gets the same id (and so its place back): FNV-1a over the type and every block */
export function docId(doc: Extracted): string {
  let h = 0x811c9dc5;
  const feed = (s: string) => {
    for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  };
  feed(doc.type);
  doc.blocks.forEach((b) => { feed(b.kind); feed(b.text); });
  const chars = doc.blocks.reduce((n, b) => n + b.text.length, 0);
  return `d${h.toString(16).padStart(8, '0')}${chars.toString(36)}`;
}

/** Bytes the document takes as stored (UTF-8 of its JSON), shown in the library */
export function byteSize(doc: Extracted): number {
  let pictures = 0;
  doc.blocks.forEach((b) => { b.figs?.forEach((f) => { pictures += f.img.size; }); b.figsAfter?.forEach((f) => { pictures += f.img.size; }); pictures += b.pic?.img.size ?? 0; });
  return new TextEncoder().encode(JSON.stringify(doc)).length + pictures;
}

/** The record of a document just opened: a new one, or the old one with its place and switches kept */
export function openedMeta(old: DocMeta | undefined, doc: Extracted, id: string, size: number, now: number): DocMeta {
  const meta: DocMeta = {
    id, title: doc.title, lang: doc.lang, type: doc.type, size, addedAt: old?.addedAt ?? now, openedAt: now,
    pos: old?.pos ?? null, progress: old?.progress ?? 0, skips: old?.skips ?? {},
  };
  if (old?.translated) meta.translated = true;
  if (old?.words) meta.words = old.words;
  if (doc.pages) meta.pages = doc.pages;
  return meta;
}

/** Last opened first */
export function sortLibrary(list: DocMeta[]): DocMeta[] {
  return list.slice().sort((a, b) => b.openedAt - a.openedAt);
}

/** A saved position that still fits the document, else null */
export function validPos(pos: Pos | null | undefined, blocks: number): Pos | null {
  return pos && Number.isInteger(pos.block) && Number.isInteger(pos.sent) && pos.block >= 0 && pos.block < blocks && pos.sent >= 0 ? pos : null;
}

/** 0..100 for the list; 1 % as soon as reading has begun, 100 only at the very end */
export function percent(progress: number): number {
  if (!(progress > 0)) return 0;
  if (progress >= 1) return 100;
  return Math.min(99, Math.max(1, Math.round(progress * 100)));
}

/** Bytes -> a number and a unit; the UI translates the unit */
export function sizeParts(bytes: number): { n: string; unit: 'KB' | 'MB' | 'GB' } {
  const kb = Math.max(0, bytes) / 1024;
  if (kb < 1000) return { n: String(Math.max(1, Math.round(kb))), unit: 'KB' };
  const mb = kb / 1024;
  if (mb < 1000) return { n: mb < 10 ? mb.toFixed(1) : String(Math.round(mb)), unit: 'MB' };
  const gb = mb / 1024;
  return { n: gb < 10 ? gb.toFixed(1) : String(Math.round(gb)), unit: 'GB' };
}

/** The store in memory: tests, and the fallback where the browser refuses IndexedDB (kept for this visit) */
export function memoryStore(): LibraryStore {
  const metas = new Map<string, DocMeta>();
  const docs = new Map<string, Extracted>();
  const texts = new Map<string, StoredTexts>();
  return {
    list: async () => Array.from(metas.values()),
    getDoc: async (id) => docs.get(id) ?? null,
    put: async (meta, doc) => { metas.set(meta.id, meta); docs.set(meta.id, doc); },
    putMeta: async (meta) => { if (docs.has(meta.id)) metas.set(meta.id, meta); },
    remove: async (id) => { metas.delete(id); docs.delete(id); Array.from(texts.keys()).forEach((k) => { if (k.startsWith(`${id}:`)) texts.delete(k); }); },
    getTexts: async (key) => { const v = texts.get(key); return v ? readStored(v) : null; },
    putTexts: async (key, t) => { texts.set(key, t); },
  };
}

/// <reference lib="esnext" />
// The same book opened again after the text rules changed (L12: a figure caption now keeps all its lines), so its
// blocks and its id differ: the place and the translated blocks move to the new copy by matching blocks of the same
// kind and text. Only a close match counts, else it is another book
import type { Block, Extracted } from '../doc/model';
import type { Pair } from '../engine/models';
import type { DocMeta, LibraryStore } from './library';
import type { Pos } from './reading';
import { translationKey, type StoredTexts, type Texts } from './translation';

/** Share of old blocks that must be found again for the books to count as the same */
export const SAME_BOOK = 0.6;

const keyOf = (b: Block) => `${b.kind}\u0000${b.text}`;

/** For each old block: its index in the new blocks, or -1. Equal blocks pair up in order */
export function blockMap(old: Block[], now: Block[]): number[] {
  const free = new Map<string, number[]>();
  now.forEach((b, i) => { const k = keyOf(b); const q = free.get(k); if (q) q.push(i); else free.set(k, [i]); });
  return old.map((b) => free.get(keyOf(b))?.shift() ?? -1);
}

/** The earlier copy of a PDF just opened: same title and page count, another id. Only a PDF: the text rules that
 * change ids are the PDF ones, and the title of a pasted text is its first line, so two texts with the same first line
 * (weekly notes) would replace each other */
export function earlierCopy(list: DocMeta[], doc: Extracted, id: string): DocMeta | undefined {
  if (doc.type !== 'pdf') return undefined;
  return list.find((m) => m.id !== id && m.type === doc.type && m.title === doc.title && (m.pages ?? 0) === (doc.pages ?? 0));
}

export const sameBook = (map: number[]): boolean => map.length > 0 && map.filter((j) => j >= 0).length >= map.length * SAME_BOOK;

/** The place in the new copy: the same sentence when its block was found, else the start of the nearest found block
 * before it */
export function carryPos(pos: Pos | null, map: number[]): Pos | null {
  if (!pos) return null;
  const j = map[pos.block] ?? -1;
  if (j >= 0) return { block: j, sent: pos.sent };
  for (let i = Math.min(pos.block, map.length) - 1; i >= 0; i -= 1) {
    const k = map[i] ?? -1;
    if (k >= 0) return { block: k, sent: 0 };
  }
  return null;
}

/** Translated blocks of the old copy at their new places; blocks not found stay untranslated */
export function carryTexts(texts: Texts, map: number[], blocks: number): Texts {
  const out: Texts = new Array<string | null>(blocks).fill(null);
  map.forEach((j, i) => { const t = texts[i]; if (j >= 0 && t != null) out[j] = t; });
  return out;
}

const PAIRS: Pair[] = ['en-ru', 'ru-en'];

/** The earlier copy's record with its place moved to the new copy, after its translations were copied there; null
 * when the copy is too different to be the same book (then nothing is written) */
export async function carryOver(store: LibraryStore, prev: DocMeta, doc: Extracted, id: string): Promise<DocMeta | null> {
  const before = await store.getDoc(prev.id);
  if (!before) return null;
  const map = blockMap(before.blocks, doc.blocks);
  if (!sameBook(map)) return null;
  for (let i = 0; i < PAIRS.length; i += 1) {
    const pair = PAIRS[i] as Pair;
    const kept: StoredTexts | null = await store.getTexts(translationKey(prev.id, pair));
    if (kept) await store.putTexts(translationKey(id, pair), { v: 2, texts: carryTexts(kept.texts, map, doc.blocks.length), keys: carryTexts(kept.keys, map, doc.blocks.length) });
  }
  return { ...prev, pos: carryPos(prev.pos, map) };
}

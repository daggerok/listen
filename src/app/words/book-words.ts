/// <reference lib="esnext" />
// The words a book uses (design sections 3 and 6): its ready sets and its own entries, and which kept paragraphs a
// change of the English terms makes stale ("translated again" after Apply)
import type { Block } from '../../doc/model';
import type { Pair } from '../../engine/models';
import { translatable, type StoredTexts } from '../translation';
import type { BookWords, Fix, SayRule, Term, WordSet } from './model';
import { protectKey } from './terms';

export const NO_WORDS: BookWords = { sets: [], terms: [], fixes: [], say: [] };
export type ActiveWords = { terms: Term[]; fixes: Fix[]; say: SayRule[] };

/** Sets first, the book's own entry wins over a set's entry for the same English term; only sets of this direction */
export function activeWords(words: BookWords | undefined, sets: WordSet[], pair: Pair | null): ActiveWords {
  const w = words ?? NO_WORDS;
  const on = sets.filter((s) => s.pair === pair && w.sets.indexOf(s.id) >= 0);
  const own = new Set(w.terms.map((t) => t.en.toLowerCase()));
  const terms: Term[] = [];
  on.forEach((s) => s.terms.forEach((t) => { if (!own.has(t.en.toLowerCase()) && !terms.some((x) => x.en === t.en)) terms.push(t); }));
  const fixes: Fix[] = [];
  on.forEach((s) => s.fixes.forEach((f) => fixes.push(f)));
  const say: SayRule[] = [];
  on.forEach((s) => s.say.forEach((r) => say.push(r)));
  return { terms: (pair === 'en-ru' ? w.terms : []).concat(terms), fixes: w.fixes.concat(fixes), say: w.say.concat(say) };
}

/** A set switched on or off for the book */
export function withSet(words: BookWords | undefined, id: string, on: boolean): BookWords {
  const w = words ?? NO_WORDS;
  const sets = w.sets.filter((s) => s !== id);
  return { ...w, sets: on ? sets.concat(id) : sets };
}

/** Kept paragraphs whose protected terms differ from what the current terms would protect: they are translated again */
export function staleBlocks(blocks: Block[], stored: StoredTexts, terms: Term[]): number[] {
  const out: number[] = [];
  blocks.forEach((b, i) => {
    if (stored.texts[i] == null || !translatable(b)) return;
    if ((stored.keys[i] ?? '') !== protectKey(b.text, terms)) out.push(i);
  });
  return out;
}

/** The stored texts with these blocks cleared, so the job translates them again */
export function clearBlocks(stored: StoredTexts, blocks: number[]): StoredTexts {
  const texts = stored.texts.slice();
  const keys = stored.keys.slice();
  blocks.forEach((b) => { texts[b] = null; keys[b] = null; });
  return { v: 2, texts, keys };
}

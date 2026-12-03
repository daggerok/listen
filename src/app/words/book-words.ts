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

/** The book's own term added, or changed when `was` names the English word it had */
export function putTerm(words: BookWords | undefined, term: Term, was?: string): BookWords {
  const w = words ?? NO_WORDS;
  const key = (was ?? term.en).toLowerCase();
  const rest = w.terms.filter((t) => t.en.toLowerCase() !== key && t.en.toLowerCase() !== term.en.toLowerCase());
  return { ...w, terms: rest.concat(term) };
}

export function dropTerm(words: BookWords | undefined, en: string): BookWords {
  const w = words ?? NO_WORDS;
  return { ...w, terms: w.terms.filter((t) => t.en.toLowerCase() !== en.toLowerCase()) };
}

/** The book's own fix added, or changed when `at` is its index */
export function putFix(words: BookWords | undefined, fix: Fix, at?: number): BookWords {
  const w = words ?? NO_WORDS;
  const fixes = w.fixes.slice();
  if (at !== undefined && at >= 0 && at < fixes.length) fixes[at] = fix; else fixes.push(fix);
  return { ...w, fixes };
}

export function dropFix(words: BookWords | undefined, at: number): BookWords {
  const w = words ?? NO_WORDS;
  return { ...w, fixes: w.fixes.filter((_, i) => i !== at) };
}

/** The book's own "Say as" rule added, or changed when `at` is its index */
export function putSay(words: BookWords | undefined, rule: SayRule, at?: number): BookWords {
  const w = words ?? NO_WORDS;
  const say = w.say.slice();
  if (at !== undefined && at >= 0 && at < say.length) say[at] = rule; else say.push(rule);
  return { ...w, say };
}

export function dropSay(words: BookWords | undefined, at: number): BookWords {
  const w = words ?? NO_WORDS;
  return { ...w, say: w.say.filter((_, i) => i !== at) };
}

/** A set switched on or off for the book */
export function withSet(words: BookWords | undefined, id: string, on: boolean): BookWords {
  const w = words ?? NO_WORDS;
  const sets = w.sets.filter((s) => s !== id);
  return { ...w, sets: on ? sets.concat(id) : sets };
}

/** Sets switched on by themselves for a book dense with their words, marked as offered so turning one off keeps it off */
export function turnOnSets(words: BookWords | undefined, ids: string[]): BookWords {
  const w = ids.reduce((acc, id) => withSet(acc, id, true), words ?? NO_WORDS);
  const asked = w.asked ?? [];
  return { ...w, asked: asked.concat(ids.filter((id) => asked.indexOf(id) < 0)) };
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

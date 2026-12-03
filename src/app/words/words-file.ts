/// <reference lib="esnext" />
// The book's words as a file (design .claude/docs/repos/listen/terms-and-pronunciation.md section 5, PR 6): saved as
// listen-words.json and loaded into another book or on another device, merged with the words it has. A ready set is
// offered once to a book dense with its sign words ("This book looks like it is about options")
import type { Block } from '../../doc/model';
import type { Pair } from '../../engine/models';
import type { BookWords, Fix, SayRule, Term, WordSet } from './model';
import { hasEnglish } from './fixes';

export const WORDS_FILE = 'listen-words.json';
const KIND = 'listen-words';

const str = (v: unknown): v is string => typeof v === 'string';
const strs = (v: unknown): string[] | null => (Array.isArray(v) && v.every(str) ? v : null);

function term(v: unknown): Term | null {
  const o = v as Record<string, unknown> | null;
  if (!o || !str(o.en) || !str(o.one) || !o.en.trim() || !o.one.trim()) return null;
  const t: Term = { en: o.en.trim().toLowerCase(), one: o.one.trim() };
  (['many', 'sayOne', 'sayMany'] as const).forEach((k) => { const x = o[k]; if (str(x) && x.trim()) t[k] = x.trim(); });
  if (o.verbToo === true) t.verbToo = true;
  const forms = strs(o.forms);
  if (forms && forms.length === 12) t.forms = forms;
  return t;
}

function fix(v: unknown): Fix | null {
  const o = v as Record<string, unknown> | null;
  if (!o || !str(o.wrong) || !str(o.right) || !o.wrong.trim() || !o.right.trim()) return null;
  const f: Fix = { wrong: o.wrong.trim(), right: o.right.trim() };
  if (str(o.en) && o.en.trim()) f.en = o.en.trim().toLowerCase();
  const wrongForms = strs(o.wrongForms);
  if (wrongForms && wrongForms.length === 12) f.wrongForms = wrongForms;
  return f;
}

function rule(v: unknown): SayRule | null {
  const o = v as Record<string, unknown> | null;
  return o && str(o.text) && str(o.say) && o.text.trim() && o.say.trim() ? { text: o.text.trim(), say: o.say.trim() } : null;
}

const kept = <T,>(list: unknown, read: (v: unknown) => T | null): T[] => (Array.isArray(list) ? list.map(read).filter((x): x is T => x !== null) : []);

/** The words as the text of listen-words.json */
export function wordsFile(words: BookWords): string {
  return JSON.stringify({ kind: KIND, v: 1, sets: words.sets, terms: words.terms, fixes: words.fixes, say: words.say }, null, 2);
}

/** The words of a listen-words.json (or of a bare words object); null for anything else */
export function parseWordsFile(json: string): BookWords | null {
  let o: Record<string, unknown> | null;
  try { o = JSON.parse(json) as Record<string, unknown> | null; } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (o.kind !== undefined && o.kind !== KIND) return null;
  const has = ['sets', 'terms', 'fixes', 'say'].some((k) => Array.isArray(o?.[k]));
  if (!has) return null;
  return { sets: strs(o.sets) ?? [], terms: kept(o.terms, term), fixes: kept(o.fixes, fix), say: kept(o.say, rule) };
}

/** Loaded words added to the book's: sets joined, a loaded term wins for its English word, fixes and rules not doubled */
export function mergeWords(mine: BookWords, loaded: BookWords): BookWords {
  const sets = mine.sets.concat(loaded.sets.filter((s) => mine.sets.indexOf(s) < 0));
  const names = loaded.terms.map((t) => t.en.toLowerCase());
  const terms = mine.terms.filter((t) => names.indexOf(t.en.toLowerCase()) < 0).concat(loaded.terms);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const fixes = mine.fixes.concat(loaded.fixes.filter((f) => !mine.fixes.some((m) => same(m, f))));
  const say = mine.say.filter((r) => !loaded.say.some((l) => l.text === r.text)).concat(loaded.say);
  return { ...mine, sets, terms, fixes, say };
}

/** Sign words a text needs: this many different ones, and this many times in all */
const MIN_SIGNS = 2;
const MIN_HITS = 5;

/** Ready sets of the pair, still off and not offered yet, whose sign words the book has often enough */
export function suggestSets(blocks: Block[], sets: WordSet[], pair: Pair | null, words: BookWords): string[] {
  if (!pair) return [];
  const text = blocks.map((b) => b.text).join('\n');
  return sets.filter((s) => {
    if (s.pair !== pair || !s.signs || words.sets.indexOf(s.id) >= 0 || (words.asked ?? []).indexOf(s.id) >= 0) return false;
    let kinds = 0;
    let hits = 0;
    s.signs.forEach((w) => {
      if (!hasEnglish(text, w)) return;
      kinds += 1;
      const re = new RegExp(`(?<![A-Za-z])${w}(s|es)?(?![A-Za-z])`, 'gi');
      hits += (text.match(re) ?? []).length;
    });
    return kinds >= MIN_SIGNS && hits >= MIN_HITS;
  }).map((s) => s.id);
}

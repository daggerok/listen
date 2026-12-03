/// <reference lib="esnext" />
// "Say as" (design .claude/docs/repos/listen/terms-and-pronunciation.md 4.4): how a Russian line is spoken, never shown.
// A term's shown forms become the forms of its "Say as" spelling, a rule replaces an exact text ("P/L" -> "прибыль и
// убыток"), and with the stress marks on the stressed vowel of a marked word ("коллЫ") gets U+0301 for the voice.
// Runs after speakable(), which drops every U+0301 of the text itself
import type { SayRule, Term } from './model';
import { stressOf } from './ru-noun';
import { termForm } from './terms';

const ACUTE = '́';
const VOWEL = new RegExp('[аеёиоуыэюя]', 'u');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const capital = (w: string) => w.charAt(0) !== w.charAt(0).toLowerCase();
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** The word with U+0301 after its stressed vowel: the vowel at `at`, else the next one, else the one before */
export function withAccent(word: string, at: number): string {
  if (at < 0) return word;
  let i = -1;
  for (let k = Math.min(at, word.length - 1); k < word.length; k += 1) if (VOWEL.test(word.charAt(k).toLowerCase())) { i = k; break; }
  if (i < 0) for (let k = Math.min(at, word.length - 1); k >= 0; k -= 1) if (VOWEL.test(word.charAt(k).toLowerCase())) { i = k; break; }
  return i < 0 ? word : word.slice(0, i + 1) + ACUTE + word.slice(i + 1);
}

/** The 12 spoken forms of a term: from its "Say as" when it has one, else its own word; stress marks kept apart */
export function sayForms(term: Term, accent: boolean): string[] {
  const one = term.sayOne || term.one;
  const many = term.sayOne || term.sayMany ? term.sayMany : term.many;
  const base: Term = { en: term.en, one, ...(many ? { many } : {}), ...(!term.sayOne && !term.sayMany && term.forms ? { forms: term.forms } : {}) };
  const atOne = stressOf(one).at;
  const atMany = many ? stressOf(many).at : atOne;
  const out: string[] = [];
  for (let slot = 0; slot < 12; slot += 1) {
    const w = termForm(base, slot);
    out.push(accent ? withAccent(w, slot >= 6 ? atMany : atOne) : w);
  }
  return out;
}

/** True when the term changes anything in speech: its own "Say as", or a stress mark that the voice gets */
const speaks = (t: Term, accent: boolean) => !!(t.sayOne || t.sayMany) || (accent && [t.one, t.many].some((w) => !!w && stressOf(w).at >= 0));

/** A Russian line as the voice gets it: rules as exact text, then every shown form of a term in its spoken form */
export function sayWords(text: string, terms: Term[], rules: SayRule[], accent: boolean): string {
  let s = text;
  rules.filter((r) => r.text.trim()).slice().sort((a, b) => b.text.length - a.text.length)
    .forEach((r) => { s = s.split(r.text.trim()).join(r.say); });
  terms.filter((t) => speaks(t, accent)).forEach((t) => {
    const shown: string[] = [];
    for (let slot = 0; slot < 12; slot += 1) shown.push(termForm(t, slot).toLowerCase());
    const said = sayForms(t, accent);
    const all = shown.filter((w, i) => w && shown.indexOf(w) === i).sort((a, b) => b.length - a.length);
    if (!all.length) return;
    const re = new RegExp(`(?<![\\p{L}])(${all.map(escape).join('|')})(?![\\p{L}])`, 'giu');
    s = s.replace(re, (w) => {
      const out = said[shown.indexOf(w.toLowerCase())] ?? w;
      return capital(w) ? cap(out) : out;
    });
  });
  return s;
}

/** What ▶ says for a term: one, many and "of many" ("колл, коллы, коллов") in the spoken forms */
export function saySample(term: Term, accent: boolean): string {
  const f = sayForms(term, accent);
  return [f[0], f[6], f[7]].filter((w, i, a) => !!w && a.indexOf(w) === i).join(', ');
}

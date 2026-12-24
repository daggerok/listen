/// <reference lib="esnext" />
// Sentences of a block (plan section 3): Intl.Segmenter splits, own rules merge the splits it gets wrong (after
// abbreviations and initials). The segmenter is injected so the merge rules are tested with fixed segments
import type { Lang } from '../doc/model';
import { toChunks } from './chunks';

export type Segment = (text: string, lang: Lang) => string[];

// Unicode letter classes need the u flag; built with new RegExp because the owner's IDE checks files as ES5, where a
// /.../u literal is an error (TS1501)
const LAST_WORD = new RegExp('([\\p{L}.]+)\\.\\s*$', 'u');
const ONE_CAPITAL = new RegExp('^\\p{Lu}$', 'u');
const LOWER_START = new RegExp('^\\p{Ll}', 'u');
const LETTER_OR_DIGIT = new RegExp('[\\p{L}\\p{N}]', 'u');
// "100 долл. США": the dot of "долл." does not end the sentence before США (a real end, "5 долл. Потом", still splits)
const DOLL_END = new RegExp('(?<!\\p{L})долл\\.\\s*$', 'u');

const ABBR: Record<'en' | 'ru', string[]> = {
  en: ['mr', 'mrs', 'ms', 'dr', 'prof', 'st', 'vs', 'etc', 'e.g', 'i.e', 'fig', 'figs', 'eq', 'eqs', 'no', 'approx', 'inc', 'ltd', 'u.s', 'jr', 'sr', 'vol', 'p', 'pp', 'ch', 'cf'],
  ru: ['т.е', 'т.д', 'т.п', 'т.к', 'др', 'пр', 'ул', 'им', 'см', 'рис', 'стр', 'гл', 'г', 'гг', 'в', 'вв', 'руб', 'тыс', 'млн', 'млрд', 'с', 'проф', 'акад', 'коп', 'шт', 'ед', 'чел', 'экз', 'напр', 'прим', 'табл'],
};

function endsWithAbbr(seg: string, lang: Lang): boolean {
  const m = LAST_WORD.exec(seg);
  if (!m) return false;
  const word = (m[1] ?? '').toLowerCase();
  if (ONE_CAPITAL.test(m[1] ?? '')) return true; // an initial: "J." or "А."
  const list = lang === 'ru' ? ABBR.ru : lang === 'en' ? ABBR.en : ABBR.en.concat(ABBR.ru);
  return list.indexOf(word) >= 0;
}

/** Glues a segment to the next one when it ends with an abbreviation or an initial, or the next starts lowercase */
export function mergeSegments(segs: string[], lang: Lang): string[] {
  const out: string[] = [];
  segs.forEach((raw) => {
    const s = raw.trim();
    if (!s) return;
    const prev = out[out.length - 1];
    if (prev !== undefined && (endsWithAbbr(prev, lang) || LOWER_START.test(s) || !LETTER_OR_DIGIT.test(prev) || (DOLL_END.test(prev) && s.indexOf('США') === 0))) out[out.length - 1] = prev + ' ' + s;
    else out.push(s);
  });
  return out;
}

const intlSegment: Segment = (text, lang) => {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  if (!Seg) return text.split(/(?<=[.!?…])\s+/);
  const out: string[] = [];
  const it = new Seg(lang === 'ru' ? 'ru' : 'en', { granularity: 'sentence' }).segment(text);
  Array.from(it).forEach((s) => out.push(s.segment));
  return out;
};

// A text without punctuation (a transcript) is one endless sentence: pause goes back to its start, and the translation
// model reads only 512 tokens of it. A token is at least one character, so 500 characters always fit
const LONGEST = 500;
const PIECE = 250; // about 15 seconds of speech

/** Sentences of a block; one longer than LONGEST is cut into pieces at ; : , or a space */
export function splitSentences(text: string, lang: Lang, segment: Segment = intlSegment): string[] {
  return mergeSegments(segment(text, lang), lang).flatMap((s) => (s.length > LONGEST ? toChunks(s, PIECE) : [s]));
}

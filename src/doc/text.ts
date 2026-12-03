/// <reference lib="esnext" />
// Plain text: bytes -> string in the right encoding, string -> blocks (paragraphs and headings).
// Used for TXT files and pasted text (plan section 2)
import type { Block, Chapter } from './model';

export type Encoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1251' | 'koi8-r' | 'ibm866' | 'windows-1252';

// the most frequent Russian letters (о е а и н т с р в л): a text decoded with the right Cyrillic code page has many of them
const COMMON_RU = 'оеаинтсрвл';
const CYRILLIC_CANDIDATES: Encoding[] = ['windows-1251', 'koi8-r', 'ibm866'];

function commonRuShare(s: string): number {
  let common = 0;
  let letters = 0;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i] ?? '';
    if (/[а-яё]/i.test(c)) {
      letters += 1;
      if (COMMON_RU.indexOf(c) >= 0) common += 1;
    }
  }
  return letters ? common / letters : 0;
}

function decodes(bytes: Uint8Array, enc: Encoding, fatal: boolean): string | null {
  try { return new TextDecoder(enc, { fatal }).decode(bytes); } catch { return null; }
}

/** BOM first, then strict UTF-8, then the Cyrillic code page whose text has the most common Russian letters, else windows-1252 */
export function detectEncoding(bytes: Uint8Array): Encoding {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  if (decodes(bytes, 'utf-8', true) !== null) return 'utf-8';
  const sample = bytes.subarray(0, 64 * 1024);
  let best: Encoding = 'windows-1252';
  let bestScore = 0.3; // below this the high bytes are not Russian text
  CYRILLIC_CANDIDATES.forEach((enc) => {
    const text = decodes(sample, enc, false) ?? '';
    const score = commonRuShare(text);
    if (score > bestScore) { best = enc; bestScore = score; }
  });
  return best;
}

export function decodeText(bytes: Uint8Array): string {
  const enc = detectEncoding(bytes);
  return (decodes(bytes, enc, false) ?? '').replace(/^﻿/, '');
}

const SENTENCE_END = /[.!?…:;"»”')\]]$/;
const CHAPTER_WORD = /^(chapter|part|book|prologue|epilogue|introduction|preface|глава|часть|книга|пролог|эпилог|введение|предисловие)\b/i;
// Unicode letter classes need the u flag; built with new RegExp because the owner's IDE checks files as ES5, where a
// /.../u literal is an error (TS1501)
const LETTER_HYPHEN_END = new RegExp('\\p{L}-$', 'u');
const LOWER_START = new RegExp('^\\p{Ll}', 'u');
const UPPER3 = new RegExp('\\p{Lu}{3}', 'u');

/** Removes soft hyphens and expands the ff, fi, fl ligatures */
export function normalizeChars(s: string): string {
  return s.replace(/­/g, '').replace(/[ﬀ-ﬆ]/g, (c) => c.normalize('NFKC'));
}

/** Joins two wrapped lines: a word broken by a hyphen at the end of a line is glued back when the next line goes on in lowercase */
export function joinLines(a: string, b: string): string {
  if (!a) return b;
  if (!b) return a;
  if (LETTER_HYPHEN_END.test(a) && LOWER_START.test(b)) return a.slice(0, -1) + b;
  return a + ' ' + b;
}

// a paragraph whose lines were wrapped at a fixed width (an e-text): most lines are close to the longest one
function isHardWrapped(lines: string[]): boolean {
  if (lines.length < 3) return false;
  const max = Math.max.apply(null, lines.map((l) => l.length));
  if (max < 40) return false;
  const near = lines.slice(0, -1).filter((l) => l.length >= max * 0.6).length;
  return near >= (lines.length - 1) * 0.7;
}

function isHeading(text: string): boolean {
  if (text.length > 80 || SENTENCE_END.test(text)) return false;
  return CHAPTER_WORD.test(text) || /^#{1,3}\s/.test(text) || (text === text.toUpperCase() && UPPER3.test(text));
}

/** Blank line = new paragraph; single newlines are unwrapped in hard-wrapped text, kept as separate paragraphs otherwise */
export function plainToBlocks(raw: string): Block[] {
  const text = normalizeChars(raw.replace(/\r\n?/g, '\n')).replace(/\t/g, ' ');
  const blocks: Block[] = [];
  text.split(/\n\s*\n/).forEach((para) => {
    const lines = para.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (!lines.length) return;
    const parts = isHardWrapped(lines) ? [lines.reduce(joinLines, '')] : lines;
    parts.forEach((p) => {
      const heading = parts.length === 1 && isHeading(p);
      blocks.push({ kind: heading ? 'h' : 'p', text: heading ? p.replace(/^#{1,3}\s+/, '') : p });
    });
  });
  return blocks;
}

/** Chapters of a text without an outline: headings that name a chapter, else every heading, else parts of `size` blocks */
export function chaptersOfBlocks(blocks: Block[], partTitle: (n: number) => string, size = 150): Chapter[] {
  const heads = blocks.map((b, i) => ({ b, i })).filter((x) => x.b.kind === 'h');
  const named = heads.filter((x) => CHAPTER_WORD.test(x.b.text));
  const use = named.length >= 2 ? named : heads.length >= 2 ? heads : [];
  if (use.length) {
    const out: Chapter[] = use.map((x) => ({ title: x.b.text, start: x.i, level: 1, skip: false }));
    if (out[0] && out[0].start > 0) out.unshift({ title: partTitle(0), start: 0, level: 1, skip: false });
    return out;
  }
  const out: Chapter[] = [];
  for (let start = 0; start < blocks.length; start += size) out.push({ title: partTitle(out.length + 1), start, level: 1, skip: false });
  return out.length ? out : [{ title: partTitle(1), start: 0, level: 1, skip: false }];
}

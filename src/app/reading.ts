/// <reference lib="esnext" />
// What is read and in which order (pure): sentences per block, the next and previous position, skipped chapters,
// progress and time left by characters (plan section 3)
import type { Block, Chapter, Lang } from '../doc/model';
import { blockLang } from './lang';
import { splitSentences, type Segment } from './sentences';
import { equationLine, speakable } from './speakable';

export type Pos = { block: number; sent: number };
export type ReadDoc = { title: string; lang: Lang; blocks: Block[]; chapters: Chapter[]; pages?: number };
/** tables: 'skip' by default (owner Q7); skips: the listener's own choice per chapter index, over chapter.skip; say:
 * the book's words for the voice (src/app/words/say-words.ts), after the symbols became words */
export type ReadOptions = { equations: 'say' | 'skip'; tables?: 'read' | 'skip'; skips?: Record<number, boolean>; say?: (sentence: string, lang: Lang) => string };

/** Index of the chapter a block belongs to (the last chapter starting at or before it), -1 without chapters */
export function chapterOf(chapters: Chapter[], block: number): number {
  let lo = 0;
  let hi = chapters.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((chapters[mid]?.start ?? 0) <= block) { found = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return found;
}

/** Sentences of every block, split once per document and kept. A translated document starts with its blocks pending:
 * a pending block keeps the original text (for progress by characters) but has no sentences until fill() brings its
 * translation; reading through waits for it (whenReady) and want() tells the translator where the listener is */
export class Reading {
  private cache = new Map<number, string[]>();
  private sums: number[] | null = null;
  private waiting = new Set<number>();
  private waiters = new Map<number, Array<{ ok: () => void; fail: (e: Error) => void }>>();
  /** called with a block the listener waits for: the translator goes there next */
  want: ((block: number) => void) | null = null;
  constructor(readonly doc: ReadDoc, private opts: ReadOptions, private segment?: Segment) {}

  /** Characters before every block, counted when first asked: opening a kept translation fills every block in a row */
  private get prefix(): number[] {
    return (this.sums ??= prefixChars(this.doc.blocks));
  }

  /** Characters before a position: whole blocks before it plus the sentences before it in its block */
  private before(pos: Pos): number {
    const inBlock = this.sentences(pos.block).slice(0, pos.sent).reduce((n, s) => n + s.length + 1, 0);
    return (this.prefix[pos.block] ?? 0) + inBlock;
  }

  progress(pos: Pos): number {
    return progressOf(this.prefix, pos, this.before(pos) - (this.prefix[pos.block] ?? 0));
  }

  /** Seconds of what will really be read: skipped chapters, tables and equations take no time */
  secondsLeft(pos: Pos, rate: number): number {
    let left = -(this.before(pos) - (this.prefix[pos.block] ?? 0));
    this.doc.blocks.forEach((b, i) => {
      if (i === pos.block || (i > pos.block && !this.leftOut(i) && !this.skipped(i, pos.block))) left += b.text.length;
    });
    return secondsFor(left, rate);
  }

  setOptions(opts: ReadOptions): void { this.opts = opts; }

  pend(blocks: number[]): void { blocks.forEach((b) => { this.waiting.add(b); this.cache.delete(b); }); }

  isPending(block: number): boolean { return this.waiting.has(block); }

  pendingCount(): number { return this.waiting.size; }

  /** The translation of a pending block arrived */
  fill(block: number, text: string): void {
    const b = this.doc.blocks[block];
    if (!b) return;
    this.doc.blocks[block] = { ...b, text };
    // a chapter named by this heading gets the heading's new text (a translated document names its chapters in its language)
    if (b.kind === 'h') this.doc.chapters.forEach((c, i) => { if (c.start === block && c.title.trim() === b.text.trim()) this.doc.chapters[i] = { ...c, title: text }; });
    this.waiting.delete(block);
    this.cache.delete(block);
    this.sums = null;
    const w = this.waiters.get(block);
    this.waiters.delete(block);
    w?.forEach((x) => x.ok());
  }

  /** Resolves when a block can be read (at once when it is not pending); rejects when the translation fails */
  whenReady(block: number): Promise<void> {
    if (!this.waiting.has(block)) return Promise.resolve();
    this.want?.(block);
    return new Promise((ok, fail) => {
      const list = this.waiters.get(block) ?? [];
      list.push({ ok, fail });
      this.waiters.set(block, list);
    });
  }

  /** The translation stopped with an error: everyone waiting hears it */
  failPending(error: Error): void {
    const all = Array.from(this.waiters.values());
    this.waiters.clear();
    all.forEach((list) => list.forEach((x) => x.fail(error)));
  }

  langOf(block: number): Lang {
    return blockLang(this.doc.blocks[block]?.text ?? '', this.doc.lang);
  }

  sentences(block: number): string[] {
    if (this.waiting.has(block)) return [];
    const hit = this.cache.get(block);
    if (hit) return hit;
    const b = this.doc.blocks[block];
    const out = !b ? [] : b.kind === 'equation' ? [b.text] : splitSentences(b.text, this.langOf(block), this.segment);
    this.cache.set(block, out);
    return out;
  }

  /** What the voice says for a sentence: equations as "Equation 1.9.", symbols as words */
  spoken(pos: Pos): string {
    const b = this.doc.blocks[pos.block];
    const s = this.sentences(pos.block)[pos.sent] ?? '';
    const lang = this.langOf(pos.block);
    if (b?.kind === 'equation') return equationLine(s, lang);
    const line = speakable(s, lang);
    return this.opts.say ? this.opts.say(line, lang) : line;
  }

  /** A kind of block the listener switched off */
  private leftOut(block: number): boolean {
    const kind = this.doc.blocks[block]?.kind;
    return (kind === 'equation' && this.opts.equations === 'skip') || (kind === 'table' && (this.opts.tables ?? 'skip') === 'skip');
  }

  private readable(block: number): boolean {
    if (!this.doc.blocks[block] || this.leftOut(block)) return false;
    return this.waiting.has(block) || this.sentences(block).length > 0;
  }

  /** A chapter left out of reading through: the listener's switch, else the rule of its title */
  chapterSkipped(c: number): boolean {
    const own = this.opts.skips?.[c];
    return typeof own === 'boolean' ? own : !!this.doc.chapters[c]?.skip;
  }

  /** How much of a chapter lies before pos, 0..1 by characters */
  chapterProgress(c: number, pos: Pos): number {
    const start = this.doc.chapters[c]?.start ?? 0;
    const end = this.doc.chapters[c + 1]?.start ?? this.doc.blocks.length;
    const from = this.prefix[start] ?? 0;
    const all = (this.prefix[end] ?? 0) - from;
    if (all <= 0 || pos.block < start) return 0;
    if (pos.block >= end) return 1;
    return Math.min(1, (this.before(pos) - from) / all);
  }

  private skipped(block: number, from: number): boolean {
    const c = chapterOf(this.doc.chapters, block);
    // the chapter the listener is in is read even when it is a skipped one: they chose it
    return c >= 0 && c !== chapterOf(this.doc.chapters, from) && this.chapterSkipped(c);
  }

  /** The next sentence to read after pos, past unreadable blocks and skipped chapters; null at the end */
  next(pos: Pos): Pos | null {
    if (pos.sent + 1 < this.sentences(pos.block).length) return { block: pos.block, sent: pos.sent + 1 };
    for (let b = pos.block + 1; b < this.doc.blocks.length; b += 1) {
      if (this.skipped(b, pos.block)) {
        const c = chapterOf(this.doc.chapters, b);
        const after = this.doc.chapters[c + 1];
        if (!after) return null;
        b = after.start - 1;
        continue;
      }
      if (this.readable(b)) return { block: b, sent: 0 };
    }
    return null;
  }

  prev(pos: Pos): Pos | null {
    if (pos.sent > 0) return { block: pos.block, sent: pos.sent - 1 };
    for (let b = pos.block - 1; b >= 0; b -= 1) if (this.readable(b)) return { block: b, sent: Math.max(0, this.sentences(b).length - 1) };
    return null;
  }

  /** The first readable sentence at or after a block (a chapter start may be an empty or skipped block) */
  firstFrom(block: number): Pos | null {
    for (let b = Math.max(0, block); b < this.doc.blocks.length; b += 1) if (this.readable(b)) return { block: b, sent: 0 };
    return null;
  }

  /** Where reading starts in a new document: the first chapter that is not skipped */
  start(): Pos | null {
    const first = this.doc.chapters.find((c, i) => !this.chapterSkipped(i));
    return this.firstFrom(first ? first.start : 0);
  }
}

/** The first block on a page or after it (PDF blocks carry their page); -1 when the page is past the end */
export function blockAtPage(blocks: Block[], page: number): number {
  return blocks.findIndex((b) => (b.page ?? 0) >= page);
}

/** Characters before every block, for progress and time left by characters */
export function prefixChars(blocks: Block[]): number[] {
  const out = [0];
  blocks.forEach((b, i) => out.push((out[i] ?? 0) + b.text.length));
  return out;
}

export function progressOf(prefix: number[], pos: Pos, sentencesBefore: number): number {
  const all = prefix[prefix.length - 1] ?? 0;
  return all ? Math.min(1, ((prefix[pos.block] ?? 0) + sentencesBefore) / all) : 0;
}

/** Seconds a number of characters takes at a rate; cps = characters per second at rate 1 (about 15 for English speech) */
export function secondsFor(chars: number, rate: number, cps = 15): number {
  return Math.max(0, chars / (cps * Math.max(0.5, rate)));
}

/** A text read to its end stays at 100% until the place moves: opened again it stands on its last sentence */
export function isFinished(ended: boolean, kept: { pos: Pos | null; progress: number }, pos: Pos): boolean {
  return ended || (kept.progress === 1 && kept.pos?.block === pos.block && kept.pos.sent === pos.sent);
}

/** "1 h 05 min", "12 min", "under a minute" are built by the UI from these parts */
export function hm(seconds: number): { h: number; m: number } {
  const m = Math.round(seconds / 60);
  return { h: Math.floor(m / 60), m: m % 60 };
}

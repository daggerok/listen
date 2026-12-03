/// <reference lib="esnext" />
// Machine translation of a document (plan section 6, owner 2026-12-03: "and then read its russian translation"):
// a translated document is the same blocks and chapters with every block's text translated, sentence by sentence.
// It is read while it is being translated: the job translates from where the listener is, block by block, and the
// player waits for a block that is not there yet. Framework-free; the engine is a port (a worker in the browser,
// a fake in tests); the texts are kept per document and direction so nothing is translated twice
import { createStore, type Store } from '../shared/store';
import type { Block } from '../doc/model';
import type { Lang } from '../doc/model';
import type { Pair } from '../engine/models';
import { targetOf } from '../engine/models';
import { Reading, type ReadDoc, type ReadOptions } from './reading';

export type TranslatePort = { translate(pair: Pair, texts: string[]): Promise<string[]> };
/** The translation of every block by index, null where it is not done yet */
export type Texts = Array<string | null>;
export type JobState = { done: number; all: number; error: string; running: boolean };
/** What is kept per document and direction: the texts, and per block the key of the terms protected when it was
 * translated (src/app/words/terms.ts protectKey); a plain array kept before the words came is read with empty keys */
export type StoredTexts = { v: 2; texts: Texts; keys: Array<string | null> };
export const emptyStored = (): StoredTexts => ({ v: 2, texts: [], keys: [] });
export function readStored(v: unknown): StoredTexts {
  if (Array.isArray(v)) return { v: 2, texts: v as Texts, keys: [] };
  const s = v as Partial<StoredTexts> | null;
  return s && Array.isArray(s.texts) ? { v: 2, texts: s.texts, keys: Array.isArray(s.keys) ? s.keys : [] } : emptyStored();
}
/** Job options: keys kept so far, the key of a block as it is translated now, and how a kept text is shown (the
 * listener's words put in, src/app/words) */
export type JobOptions = { keys?: Array<string | null>; keyOf?: (block: number) => string; show?: (text: string, block: number) => string };

/** What gets translated: every block with text except equations (they are read as "Equation 1.9" in any language) */
export const translatable = (b: Block): boolean => b.kind !== 'equation' && b.text.trim() !== '';

const NAMED: Record<string, string> = { quot: '"', amp: '&', apos: "'", lt: '<', gt: '>', nbsp: ' ', laquo: '«', raquo: '»', hellip: '…' };
const ENTITY = /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi;

/** Opus-MT writes some characters as HTML entities (owner 2026-12-03: `&quot; Винер &quot;`): back to characters,
 * then a quoted part loses the spaces inside its quotes, and in Russian gets «ёлочки». Applied when a translation is
 * shown, so the texts kept before this are clean too */
export function cleanTranslation(text: string, lang: Lang): string {
  let s = text.indexOf('&') < 0 ? text : text.replace(ENTITY, (m, e: string) => {
    if (e.charAt(0) !== '#') return NAMED[e.toLowerCase()] ?? m;
    const n = e.charAt(1).toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
  });
  if ((s.split('"').length - 1) % 2 === 0) s = s.replace(/"\s*([^"]*?)\s*"/g, lang === 'ru' ? '«$1»' : '"$1"');
  return s;
}

/** Library key of a translation: one per document and direction */
export const translationKey = (docId: string, pair: Pair): string => `${docId}:${pair}`;

/** The translated document as far as it goes, and the blocks still to translate */
export function translatedReading(doc: ReadDoc, pair: Pair, texts: Texts, opts: ReadOptions, show: (text: string, block: number) => string = (x) => x): Reading {
  const reading = new Reading({ ...doc, lang: targetOf(pair), blocks: doc.blocks.slice(), chapters: doc.chapters.slice() }, opts);
  const pending: number[] = [];
  doc.blocks.forEach((b, i) => {
    const tr = texts[i];
    if (!translatable(b)) return;
    if (typeof tr === 'string') reading.fill(i, cleanTranslation(show(tr, i), targetOf(pair))); else pending.push(i);
  });
  reading.pend(pending);
  return reading;
}

/** Translates the pending blocks of `target` from the sentences of `source`, starting where the listener is and
 * going on to the end, then from the start. save() gets the texts every few blocks and when the job stops */
export class TranslationJob {
  readonly state: Store<JobState>;
  private cursor = 0;
  private run = 0; // a stop() or a new start() ends the loop of an older run
  private texts: Texts;
  private keys: Array<string | null>;
  private unsaved = 0;

  constructor(private source: Reading, readonly target: Reading, private pair: Pair, texts: Texts, private port: TranslatePort,
    private save: (texts: Texts, keys: Array<string | null>) => void, private every = 10, private opts: JobOptions = {}) {
    this.texts = source.doc.blocks.map((_, i) => texts[i] ?? null);
    this.keys = source.doc.blocks.map((_, i) => opts.keys?.[i] ?? null);
    const all = source.doc.blocks.filter(translatable).length;
    this.state = createStore<JobState>({ done: all - target.pendingCount(), all, error: '', running: false });
    target.want = (b) => { this.cursor = b; };
  }

  start(from: number): void {
    this.cursor = Math.max(0, from);
    if (this.state.get().running) return;
    this.run += 1;
    void this.loop(this.run);
  }

  /** Stops the loop, writes what is not saved yet and gives back every kept text, this session's paragraphs too */
  stop(): StoredTexts {
    this.run += 1;
    if (this.state.get().running) this.state.set((s) => ({ ...s, running: false }));
    if (this.unsaved) { this.unsaved = 0; this.save(this.texts.slice(), this.keys.slice()); }
    return { v: 2, texts: this.texts.slice(), keys: this.keys.slice() };
  }

  /** The next pending block at or after the cursor, then from the start; -1 when all are done */
  private nextBlock(): number {
    const n = this.source.doc.blocks.length;
    for (let i = 0; i < n; i += 1) {
      const b = (this.cursor + i) % n;
      if (this.target.isPending(b)) return b;
    }
    return -1;
  }

  private async loop(run: number): Promise<void> {
    this.state.set((s) => ({ ...s, running: true, error: '' }));
    for (;;) {
      if (run !== this.run) return;
      const b = this.nextBlock();
      if (b < 0) break;
      const at = this.cursor; // want() may move it while the engine works
      let out: string[];
      try {
        out = await this.port.translate(this.pair, this.source.sentences(b));
      } catch (e) {
        if (run !== this.run) return;
        const error = e instanceof Error ? e.message : String(e);
        this.state.set((s) => ({ ...s, running: false, error }));
        this.target.failPending(new Error('translate'));
        if (this.unsaved) { this.unsaved = 0; this.save(this.texts.slice(), this.keys.slice()); }
        return;
      }
      if (run !== this.run || !this.target.isPending(b)) continue;
      const text = out.map((x) => x.trim()).filter(Boolean).join(' ');
      this.texts[b] = text;
      this.keys[b] = this.opts.keyOf ? this.opts.keyOf(b) : null;
      this.target.fill(b, cleanTranslation(this.opts.show ? this.opts.show(text, b) : text, targetOf(this.pair)));
      if (this.cursor === at) this.cursor = b + 1;
      this.unsaved += 1;
      if (this.unsaved >= this.every) { this.unsaved = 0; this.save(this.texts.slice(), this.keys.slice()); }
      this.state.set((s) => ({ ...s, done: s.done + 1 }));
    }
    this.state.set((s) => ({ ...s, running: false }));
    if (this.unsaved) { this.unsaved = 0; this.save(this.texts.slice(), this.keys.slice()); }
  }
}

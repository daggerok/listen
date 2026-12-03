/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Local only: a real book through the same PDF rules, skipped unless BOOK=<absolute path to a PDF>. Prints counts and
// timings only, never the book's text (plan section 9). Example: BOOK=/path/book.pdf bun test src/doc/book.test.ts
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { chapterOf } from '../app/reading';
import { documentToText, type PdfDoc } from './pdf-doc';

const BOOK = process.env.BOOK ?? '';

test.skipIf(!BOOK)('a real book: pages, chapters from the outline, skipped back matter, no watermark, under 5 s', async () => {
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs' as string)) as { getDocument(o: { data: Uint8Array; verbosity: number }): { promise: Promise<unknown>; destroy(): Promise<void> } };
  const started = Date.now();
  const task = pdfjs.getDocument({ data: new Uint8Array(readFileSync(BOOK)), verbosity: 0 });
  const doc = await documentToText((await task.promise) as PdfDoc, 'book.pdf', 'Front matter');
  const ms = Date.now() - started;
  void task.destroy();
  const words = doc.blocks.reduce((n, b) => n + b.text.split(/\s+/).length, 0);
  const kinds: Record<string, number> = {};
  doc.blocks.forEach((b) => { kinds[b.kind] = (kinds[b.kind] ?? 0) + 1; });
  const domainBlocks = doc.blocks.filter((b) => /^\S*\b[\w-]+\.(com|org|net|ru|io|info)\b\S*$/i.test(b.text.trim())).length;
  const skipped = doc.chapters.filter((c) => c.skip).length;
  const sizes = doc.chapters.map((c, i) => (doc.chapters[i + 1]?.start ?? doc.blocks.length) - c.start);
  console.log(JSON.stringify({ ms, pages: doc.pages, blocks: doc.blocks.length, words, kinds, chapters: doc.chapters.length, skipped, largestChapterBlocks: Math.max.apply(null, sizes), domainBlocks, lastBlockChapter: chapterOf(doc.chapters, doc.blocks.length - 1) }));
  expect(doc.chapters.length).toBeGreaterThan(5);
  expect(skipped).toBeGreaterThan(0);
  expect(domainBlocks).toBe(0);
  expect(ms).toBeLessThan(5000);
});

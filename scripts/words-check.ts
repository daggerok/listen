/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Local only (design .claude/docs/repos/listen/terms-and-pronunciation.md, PR 2): runs a book through the real Opus-MT
// model with the "Finance: options" terms protected by stand-ins and counts how often a stand-in is lost. Prints
// counts only; the sample sentences go to the ignored books/words-check.txt, never to the terminal or a commit.
// Usage: bun scripts/words-check.ts /absolute/path/book.pdf [sentences, default 300]   (needs `bun run models` once)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { env, pipeline } from '@huggingface/transformers';
import { documentToText, type PdfDoc } from '../src/doc/pdf-doc';
import { splitSentences } from '../src/app/sentences';
import { FINANCE_OPTIONS } from '../src/app/words/sets/finance-options';
import { freeStandIns } from '../src/app/words/stand-ins';
import { findTerms, protect, render, restore } from '../src/app/words/terms';

const repo = join(__dirname, '..');

async function sentencesOf(path: string): Promise<string[]> {
  if (!/\.pdf$/i.test(path)) return splitSentences(readFileSync(path, 'utf8'), 'en');
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs' as string)) as { getDocument(o: { data: Uint8Array; verbosity: number }): { promise: Promise<unknown>; destroy(): Promise<void> } };
  const task = pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 });
  const doc = await documentToText((await task.promise) as PdfDoc, 'book.pdf', 'Front matter');
  void task.destroy();
  const out: string[] = [];
  doc.blocks.forEach((b) => { if (b.kind === 'p' || b.kind === 'caption') splitSentences(b.text, 'en').forEach((s) => out.push(s)); });
  return out;
}

async function main() {
  const [path, max = '300'] = process.argv.slice(2);
  if (!path) throw new Error('usage: bun scripts/words-check.ts /absolute/path/book.pdf [sentences]');
  env.allowRemoteModels = false;
  env.localModelPath = join(repo, 'models') + '/';
  const translate = (await pipeline('translation', 'Xenova/opus-mt-en-ru', { dtype: 'q8' })) as unknown as (t: string[]) => Promise<Array<{ translation_text: string }>>;
  const one = async (t: string) => (await translate([t]))[0]?.translation_text ?? '';
  const all = await sentencesOf(path);
  const terms = FINANCE_OPTIONS.terms;
  const pool = freeStandIns(all.join(' '));
  const withTerms = all.filter((s) => findTerms(s, terms).length).slice(0, Number(max));
  let lost = 0;
  let protectedSentences = 0;
  const samples: string[] = [];
  const started = Date.now();
  for (let i = 0; i < withTerms.length; i += 1) {
    const s = withTerms[i] ?? '';
    const p = protect(s, terms, pool);
    if (!p.slots.length) continue;
    protectedSentences += 1;
    const r = restore(await one(p.text), p.slots);
    if (!r.ok) lost += 1;
    if (samples.length < 50) samples.push(`EN: ${s}\nPLAIN: ${await one(s)}\nWORDS: ${r.ok ? render(r.text, terms) : '(stand-in lost, plain translation used)'}\n`);
  }
  const out = join(repo, 'books', 'words-check.txt');
  writeFileSync(out, samples.join('\n'));
  console.log(JSON.stringify({ sentences: all.length, withTerms: withTerms.length, protected: protectedSentences, lost, lostShare: protectedSentences ? Math.round((lost / protectedSentences) * 1000) / 10 + '%' : '0%', standIns: pool.length, seconds: Math.round((Date.now() - started) / 1000) }));
  console.log('samples (local, ignored by git):');
  console.log(out);
}

main().catch((err: unknown) => { console.error(err); process.exitCode = 1; });

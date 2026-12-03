/// <reference lib="esnext" />
// One entry for every input: a file (sniffed by its first bytes, then its extension) or pasted text -> Extracted
import { detectLang } from '../app/lang';
import { ExtractError, type Extracted } from './model';
import { chaptersOfBlocks, decodeText, plainToBlocks } from './text';
import type { Progress } from './pdf-doc';

export const MAX_BYTES = 200 * 1024 * 1024;

export type Kind = 'pdf' | 'txt' | null;

/** PDF by its %PDF- signature or extension; text by extension or, without one, when the bytes have no NUL */
export function sniff(name: string, head: Uint8Array): Kind {
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'pdf';
  const ext = (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (['txt', 'text', 'md', 'markdown', 'csv', 'log'].indexOf(ext) >= 0) return 'txt';
  return ext === '' && head.indexOf(0) < 0 ? 'txt' : null;
}

export type Labels = { front: string; part: (n: number) => string; pasted: string };

function fromText(text: string, name: string, type: 'txt' | 'paste', labels: Labels): Extracted {
  const blocks = plainToBlocks(text);
  if (!blocks.length) throw new ExtractError('empty');
  const firstLine = blocks[0]?.text ?? '';
  const title = type === 'paste' ? (firstLine.length > 60 ? firstLine.slice(0, 57).trim() + '...' : firstLine) || labels.pasted : name.replace(/\.[a-z0-9]+$/i, '');
  return { title, name, type, lang: detectLang(text.slice(0, 20000)), blocks, chapters: chaptersOfBlocks(blocks, labels.part) };
}

export function extractPasted(text: string, labels: Labels): Extracted {
  return fromText(text, '', 'paste', labels);
}

export async function extractFile(file: File, labels: Labels, onProgress?: Progress): Promise<Extracted> {
  if (file.size > MAX_BYTES) throw new ExtractError('too-big');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(file.name, bytes.subarray(0, 8));
  if (kind === 'txt') return fromText(decodeText(bytes), file.name, 'txt', labels);
  if (kind !== 'pdf') throw new ExtractError('unsupported');
  const { extractPdf } = await import('./pdf');
  const doc = await extractPdf(bytes, file.name, labels.front, onProgress);
  const sample = doc.blocks.slice(0, 400).map((b) => b.text).join(' ');
  const chapters = doc.chapters.length ? doc.chapters : chaptersOfBlocks(doc.blocks, labels.part);
  return { ...doc, chapters, lang: detectLang(sample) };
}

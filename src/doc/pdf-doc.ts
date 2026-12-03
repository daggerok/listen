/// <reference lib="esnext" />
// A loaded PDF -> blocks and chapters (no browser globals, so the local book check can run it under Bun):
// pdf-lines.ts groups items into lines, pdf-clean.ts cleans them up, the outline becomes chapters
import { ExtractError, type Extracted } from './model';
import { bodyHeight, pageLines, toPdfItems, type Line } from './pdf-lines';
import { chaptersFromOutline, dropRepeated, looksScanned, titleKey, toBlocks, type OutlineEntry } from './pdf-clean';

type OutlineNode = { title: string; dest: unknown; items?: OutlineNode[] };
export type PdfDoc = {
  numPages: number;
  getPage(n: number): Promise<{ getViewport(o: { scale: number }): { height: number }; getTextContent(): Promise<{ items: unknown[] }> }>;
  getOutline(): Promise<OutlineNode[] | null>;
  getDestination(name: string): Promise<unknown[] | null>;
  getPageIndex(ref: unknown): Promise<number>;
  getMetadata(): Promise<{ info?: unknown }>;
};

async function resolveOutline(doc: PdfDoc): Promise<OutlineEntry[]> {
  const out: OutlineEntry[] = [];
  const walk = async (nodes: OutlineNode[], level: 1 | 2) => {
    for (const n of nodes) {
      try {
        const dest = typeof n.dest === 'string' ? await doc.getDestination(n.dest) : (n.dest as unknown[] | null);
        if (Array.isArray(dest) && dest[0] != null) {
          const ref = dest[0];
          const page = typeof ref === 'number' ? ref + 1 : (await doc.getPageIndex(ref)) + 1;
          const mode = (dest[1] as { name?: string } | undefined)?.name;
          const y = mode === 'XYZ' && typeof dest[3] === 'number' ? dest[3] : mode === 'FitH' && typeof dest[2] === 'number' ? dest[2] : null;
          out.push({ title: n.title, page, y, level });
        }
      } catch { /* a broken destination: that entry is left out */ }
      if (level === 1 && n.items?.length) await walk(n.items, 2);
    }
  };
  const outline = await doc.getOutline().catch(() => null);
  if (outline) await walk(outline, 1);
  return out;
}

/** A loaded pdf.js document -> blocks and chapters; progress: (pages done, pages) while the text is read */
export async function documentToText(doc: PdfDoc, name: string, front: string, onProgress?: (done: number, all: number) => void): Promise<Omit<Extracted, 'lang'>> {
  const pages: Line[][] = [];
  const heights: number[] = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const page = await doc.getPage(n);
    heights.push(page.getViewport({ scale: 1 }).height);
    pages.push(pageLines(toPdfItems((await page.getTextContent()).items), n));
    onProgress?.(n, doc.numPages);
  }
  if (looksScanned(pages.map((p) => p.reduce((s, l) => s + l.text.length, 0)))) throw new ExtractError('scanned');
  const all: Line[] = [];
  pages.forEach((p) => p.forEach((l) => all.push(l)));
  const body = bodyHeight(all);
  const entries = await resolveOutline(doc);
  const blocks = toBlocks(dropRepeated(pages, heights, body, new Set(entries.map((e) => titleKey(e.title)))), body);
  if (!blocks.length) throw new ExtractError('empty');
  const info = ((await doc.getMetadata().catch(() => ({ info: undefined }))).info ?? {}) as { Title?: unknown };
  const metaTitle = typeof info.Title === 'string' ? info.Title.trim() : '';
  return {
    title: metaTitle || name.replace(/\.pdf$/i, ''),
    name,
    type: 'pdf',
    blocks,
    chapters: chaptersFromOutline(entries, blocks, front),
    pages: doc.numPages,
  };
}

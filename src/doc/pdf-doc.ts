/// <reference lib="esnext" />
// A loaded PDF -> blocks and chapters (no browser globals, so the local book check can run it under Bun):
// pdf-lines.ts groups items into lines, pdf-clean.ts cleans them up, the outline becomes chapters
import { ExtractError, type Extracted, type Figure } from './model';
import { keepBoxes, placeFigures, type Box } from './pdf-images';
import { bodyHeight, pageLines, toPdfItems, type Line } from './pdf-lines';
import { chaptersFromOutline, dropRepeated, looksScanned, titleKey, toBlocks, type OutlineEntry } from './pdf-clean';

export type PdfPage = { getViewport(o: { scale: number }): { width: number; height: number }; getTextContent(): Promise<{ items: unknown[] }> };
/** The browser side of pictures (src/doc/pdf.ts): where a page draws images, and the kept boxes cut out of a page */
export type Pictures = { boxes(page: PdfPage): Promise<Box[]>; cut(n: number, boxes: Box[]): Promise<Array<Figure | null>> };
type OutlineNode = { title: string; dest: unknown; items?: OutlineNode[] };
export type PdfDoc = {
  numPages: number;
  getPage(n: number): Promise<PdfPage>;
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
          const x = mode === 'XYZ' && typeof dest[2] === 'number' ? dest[2] : undefined;
          out.push({ title: n.title, page, y, x, level });
        }
      } catch { /* a broken destination: that entry is left out */ }
      if (level === 1 && n.items?.length) await walk(n.items, 2);
    }
  };
  const outline = await doc.getOutline().catch(() => null);
  if (outline) await walk(outline, 1);
  return out;
}

export type Progress = (done: number, all: number, step: 'text' | 'pictures') => void;

/** A loaded pdf.js document -> blocks and chapters; progress: (pages done, pages, step) while the text is read and
 * then while the pictures are cut out (only pages that have some) */
export async function documentToText(doc: PdfDoc, name: string, front: string, onProgress?: Progress, pictures?: Pictures): Promise<Omit<Extracted, 'lang'>> {
  const pages: Line[][] = [];
  const heights: number[] = [];
  const sizes: Array<[number, number]> = [];
  const boxes: Box[][] = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const page = await doc.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    heights.push(vp.height);
    sizes.push([vp.width, vp.height]);
    pages.push(pageLines(toPdfItems((await page.getTextContent()).items), n));
    boxes.push(pictures ? await pictures.boxes(page).catch(() => []) : []);
    onProgress?.(n, doc.numPages, 'text');
  }
  if (looksScanned(pages.map((p) => p.reduce((s, l) => s + l.text.length, 0)))) throw new ExtractError('scanned');
  const all: Line[] = [];
  pages.forEach((p) => p.forEach((l) => all.push(l)));
  const body = bodyHeight(all);
  const entries = await resolveOutline(doc);
  const blocks = toBlocks(dropRepeated(pages, heights, body, new Set(entries.map((e) => titleKey(e.title)))), body);
  if (!blocks.length) throw new ExtractError('empty');
  if (pictures) {
    const kept = keepBoxes(boxes, sizes);
    // formula lines are cut in the same pass as the pictures of their page (one drawing per page)
    const formulas = new Map<number, number[]>();
    blocks.forEach((b, i) => { if (b.box && b.page) formulas.set(b.page, (formulas.get(b.page) ?? []).concat(i)); });
    const withPics = kept.map((b, i) => (b.length || formulas.has(i + 1) ? i + 1 : 0)).filter(Boolean);
    const found: Array<{ page: number; top: number; left?: number; fig: Figure }> = [];
    for (let i = 0; i < withPics.length; i += 1) {
      const n = withPics[i] ?? 0;
      const list = kept[n - 1] ?? [];
      const own = formulas.get(n) ?? [];
      const all = list.concat(own.map((k) => blocks[k]?.box).filter((b): b is Box => !!b));
      const figs = await pictures.cut(n, all).catch(() => []);
      figs.forEach((fig, j) => {
        if (!fig) return;
        if (j < list.length) { found.push({ page: n, top: list[j]?.y2 ?? 0, left: list[j]?.x1, fig }); return; }
        const formula = blocks[own[j - list.length] ?? -1];
        if (formula) formula.pic = { ...fig, em: Math.round((fig.w / body) * 100) / 100 };
      });
      onProgress?.(i + 1, withPics.length, 'pictures');
    }
    placeFigures(blocks, found);
  }
  blocks.forEach((b) => { delete b.box; delete b.until; });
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

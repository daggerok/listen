/// <reference lib="esnext" />
// Pictures of a PDF (pure, no pdf.js; owner 2026-12-03: "so we should see here an image"). pdf.js lists the drawing
// operations of a page; every image is drawn into the unit square of the current transform, so its box on the page
// is that square through the transform. Boxes too small (icons, bullets), covering the page (backgrounds, scans) or
// at the same place on many pages (logos) are left out. A kept picture goes in front of the block that follows it on
// the page, so block numbers (the place in the book, translations) do not move
import { isLeftOf, type Block, type Figure } from './model';

/** PDF units, origin at the bottom left of the page */
export type Box = { x1: number; y1: number; x2: number; y2: number };
type M = [number, number, number, number, number, number];
/** The operation codes used here, from pdf.js OPS */
export type Ops = { save: number; restore: number; transform: number; paintFormXObjectBegin: number; paintFormXObjectEnd: number; images: number[] };

const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const asM = (v: unknown): M | null => (Array.isArray(v) && v.length === 6 && v.every((x) => typeof x === 'number') ? (v as M) : null);

/** The boxes of the images a page draws, in drawing order */
export function imageBoxes(fnArray: number[], argsArray: unknown[], ops: Ops): Box[] {
  const out: Box[] = [];
  const stack: M[] = [];
  let ctm: M = [1, 0, 0, 1, 0, 0];
  const images = new Set(ops.images);
  fnArray.forEach((fn, i) => {
    const args = argsArray[i] as unknown[] | null;
    if (fn === ops.save) stack.push(ctm);
    else if (fn === ops.restore) ctm = stack.pop() ?? ctm;
    else if (fn === ops.transform) { const m = asM(args); if (m) ctm = mul(ctm, m); }
    else if (fn === ops.paintFormXObjectBegin) { stack.push(ctm); const m = asM(args?.[0]); if (m) ctm = mul(ctm, m); }
    else if (fn === ops.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
    else if (images.has(fn)) {
      const xs = [ctm[4], ctm[0] + ctm[4], ctm[2] + ctm[4], ctm[0] + ctm[2] + ctm[4]];
      const ys = [ctm[5], ctm[1] + ctm[5], ctm[3] + ctm[5], ctm[1] + ctm[3] + ctm[5]];
      out.push({ x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) });
    }
  });
  return out;
}

/** A box on the page -> its pixel rectangle on the drawn page, given the viewport's transform (any rotation) */
export function toPixels(t: number[], b: Box): { x: number; y: number; w: number; h: number } {
  const [a = 1, bb = 0, c = 0, d = 1, e = 0, f = 0] = t;
  const xs: number[] = [];
  const ys: number[] = [];
  [[b.x1, b.y1], [b.x2, b.y2], [b.x1, b.y2], [b.x2, b.y1]].forEach(([x = 0, y = 0]) => { xs.push(a * x + c * y + e); ys.push(bb * x + d * y + f); });
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export const MIN_SIDE = 48; // points: two thirds of an inch
const key = (b: Box) => [b.x1, b.y1, b.x2, b.y2].map((v) => Math.round(v / 4)).join(',');

/** Per page: the boxes worth showing. size = [width, height] of each page in points */
export function keepBoxes(pages: Box[][], size: Array<[number, number]>): Box[][] {
  const seen = new Map<string, number>();
  pages.forEach((boxes) => { new Set(boxes.map(key)).forEach((k) => seen.set(k, (seen.get(k) ?? 0) + 1)); });
  const repeated = Math.max(3, Math.ceil(pages.length * 0.05));
  return pages.map((boxes, i) => {
    const [w, h] = size[i] ?? [612, 792];
    const kept: Box[] = [];
    boxes.forEach((b) => {
      const bw = b.x2 - b.x1;
      const bh = b.y2 - b.y1;
      if (bw < MIN_SIDE || bh < MIN_SIDE) return;
      if (bw * bh > w * h * 0.85) return;
      if ((seen.get(key(b)) ?? 0) >= repeated) return;
      // one picture drawn in pieces (tiles, a mask and its image): the first box takes the others that overlap it
      const into = kept.find((k) => b.x1 < k.x2 && b.x2 > k.x1 && b.y1 < k.y2 && b.y2 > k.y1);
      if (into) { into.x1 = Math.min(into.x1, b.x1); into.y1 = Math.min(into.y1, b.y1); into.x2 = Math.max(into.x2, b.x2); into.y2 = Math.max(into.y2, b.y2); return; }
      kept.push({ ...b });
    });
    return kept;
  });
}

/** Pictures with their page and top (y of the box top, PDF units) -> attached in front of the next block: the first
 * block on the same page below the picture's top, else the first block of a later page, else after the last block */
export function placeFigures(blocks: Block[], figures: Array<{ page: number; top: number; left?: number; fig: Figure }>): void {
  figures.forEach(({ page, top, left, fig }) => {
    const at = blocks.findIndex((b) => (b.page ?? 0) > page || ((b.page ?? 0) === page && (b.y ?? 0) < top && !isLeftOf(b, left)));
    const target = blocks[at < 0 ? blocks.length - 1 : at];
    if (!target) return;
    if (at < 0) target.figsAfter = [...(target.figsAfter ?? []), fig];
    else target.figs = [...(target.figs ?? []), fig];
  });
}

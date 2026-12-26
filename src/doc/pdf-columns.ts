/// <reference lib="esnext" />
// Text columns on a PDF page (pure): finds the empty strip between two of them and gives the page back in reading order.
// Lines that cross the strip (a title, an abstract, a wide table) cut the page into bands; inside a band the left
// column comes whole before the right one. A table also has such strips, so both sides must look like running text:
// wide lines that fill their column, many of them starting in lowercase, with no wide gaps inside. A side may be columns
// again (a page in three or four)
import type { PdfItem } from './pdf-lines';

/** until: the left edge of the next column, only for items that have one on their right */
export type Region = { items: PdfItem[]; until?: number };

/** x: the left edge of the right side; left, right: the columns inside a side, null for a side in one column */
type Columns = { x: number; left: Columns | null; right: Columns | null };

const MIN_GAP = 0.8; // of the font height: wider than a space of justified text, narrower than any real gutter
const LOWER_START = new RegExp('^[^\\p{L}\\p{N}]*\\p{Ll}', 'u'); // a cell such as "$500 (most" starts with a number

const size = (i: PdfItem) => i.h || 8;
const right = (i: PdfItem) => i.x + i.w;
const share = (row: PdfItem[][], ok: (r: PdfItem[]) => boolean) => row.filter(ok).length / row.length;

function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

const widest = (row: PdfItem[]) => Math.max.apply(null, row.map(right)) - (row[0]?.x ?? 0);

function hasWideGap(row: PdfItem[]): boolean {
  let end = row[0]?.x ?? 0;
  return row.some((i) => { const wide = i.x - end > size(i) * 2; end = Math.max(end, right(i)); return wide; });
}

function isProse(rows: PdfItem[][], h: number): boolean {
  const from = Math.min.apply(null, rows.map((r) => r[0]?.x ?? 0));
  const width = Math.max.apply(null, rows.map((r) => (r[0]?.x ?? 0) + widest(r))) - from;
  return median(rows.map(widest)) >= h * 8
    && share(rows, (r) => widest(r) >= width * 0.6) >= 0.5
    && share(rows, (r) => LOWER_START.test(r.map((i) => i.str).join(' ').trim())) >= 0.25
    && share(rows, hasWideGap) <= 0.5;
}

/** A row against the right column's left edge x: null when it crosses the strip, else its two sides */
function sides(row: PdfItem[], x: number, gap: number): [PdfItem[], PdfItem[]] | null {
  const l = row.filter((i) => i.x < x - 1);
  const r = row.filter((i) => i.x >= x - 1);
  const end = l.length ? Math.max.apply(null, l.map(right)) : -Infinity;
  if (end > x - 1 || (r.length && end > (r[0]?.x ?? 0) - gap)) return null;
  return [l, r];
}

/** Per row: is it in a band (rows between two crossing ones) with text on both sides? Short lines of a page in one
 * column, such as the end of a paragraph above a table, have nothing on the right and must not vouch for the table */
function inPairedBand(split: Array<[PdfItem[], PdfItem[]] | null>): boolean[] {
  const out: boolean[] = [];
  let from = 0;
  for (let i = 0; i <= split.length; i++) {
    if (split[i]) continue;
    const band = split.slice(from, i);
    const paired = band.some((s) => s?.[0].length) && band.some((s) => s?.[1].length);
    band.forEach(() => out.push(paired));
    if (i < split.length) out.push(false);
    from = i + 1;
  }
  return out;
}

/** The columns of a page, null for a page in one column. Rows are sorted by x. inside: the rows are a side of a page
 * already cut, where a strip that most rows cross is only wide spaces of justified text */
function findColumns(rows: PdfItem[][], h: number, inside = false): Columns | null {
  const all = rows.flat();
  const from = Math.min.apply(null, all.map((i) => i.x));
  const width = Math.max.apply(null, all.map(right)) - from;
  const gap = h * MIN_GAP;
  // where text starts after a gap or starts a row, in the middle half of the page
  const starts = new Map<number, number>();
  rows.forEach((row) => {
    let end = -Infinity;
    row.forEach((i) => {
      if (i.x - end >= gap && i.x > from + width * 0.25 && i.x < from + width * 0.75) starts.set(Math.floor(i.x), (starts.get(Math.floor(i.x)) ?? 0) + 1);
      end = Math.max(end, right(i));
    });
  });
  const isText = (side: PdfItem[][]) => isProse(side, h) || findColumns(side, h, true) !== null;
  let best = null as { x: number; l: PdfItem[][]; r: PdfItem[][] } | null;
  let most = 0;
  starts.forEach((n, x) => {
    if (n < 2) return;
    const split = rows.map((row) => sides(row, x, gap));
    const paired = inPairedBand(split);
    const both = split.filter((_, i) => paired[i]);
    const l = both.map((s) => s?.[0] ?? []).filter((r) => r.length);
    const r = both.map((s) => s?.[1] ?? []).filter((s) => s.length);
    const lines = Math.min(l.length, r.length);
    // a few split rows among full lines are a table or a formula, not columns
    const crossing = split.filter((s) => !s).length;
    if (lines <= most || lines < (crossing > 3 ? 5 : 3) || (inside && crossing > lines) || !isText(l) || !isText(r)) return;
    best = { x, l, r };
    most = lines;
  });
  return best && { x: best.x, left: findColumns(best.l, h, true), right: findColumns(best.r, h, true) };
}

/** Rows cut by the columns, in reading order; until: the column on the right of all these rows */
function cut(rows: PdfItem[][], columns: Columns | null, h: number, until?: number): Region[] {
  if (!columns) return rows.length ? [until === undefined ? { items: rows.flat() } : { items: rows.flat(), until }] : [];
  const { x, left, right: rest } = columns;
  const out: Region[] = [];
  let l: PdfItem[][] = [];
  let r: PdfItem[][] = [];
  let full: PdfItem[][] = [];
  const flush = () => {
    out.push(...cut(full, null, h, until), ...cut(l, left, h, x), ...cut(r, rest, h, until));
    l = []; r = []; full = [];
  };
  rows.forEach((row) => {
    const s = sides(row, x, h * MIN_GAP);
    if (!s) { if (l.length || r.length) flush(); full.push(row); return; }
    if (full.length) flush();
    if (s[0].length) l.push(s[0]);
    if (s[1].length) r.push(s[1]);
  });
  flush();
  return out;
}

/** Rows of a page (each sorted by x), top to bottom -> regions in reading order; one region for a page in one column */
export function regions(rows: PdfItem[][]): Region[] {
  const h = median(rows.flat().map(size));
  return cut(rows, rows.length ? findColumns(rows, h) : null, h);
}

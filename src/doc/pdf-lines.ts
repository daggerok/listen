/// <reference lib="esnext" />
// PDF text items -> lines (pure, no pdf.js): items on one baseline become one line, left to right. Grouping follows
// credit-cards-reports src/pdf-text.ts; here a line also keeps its height, left edge and width for the cleanup rules
import { regions } from './pdf-columns';

export type PdfItem = { str: string; x: number; y: number; w: number; h: number };
/** y = baseline from the page bottom (PDF units), h = font height; cells only when the line has gaps wider than two
 * font heights (a table row): its texts between those gaps; until: a line of a left column, where the right one starts */
export type Line = { text: string; x: number; y: number; w: number; h: number; page: number; cells?: string[]; spans?: Array<[number, number]>; until?: number };

type RawItem = { str?: unknown; transform?: number[]; width?: number; height?: number };

export function toPdfItems(items: unknown[]): PdfItem[] {
  const out: PdfItem[] = [];
  items.forEach((raw) => {
    const i = raw as RawItem;
    if (typeof i.str !== 'string' || !i.transform) return;
    const h = i.height || Math.abs(i.transform[3] ?? 0);
    out.push({ str: i.str, x: i.transform[4] ?? 0, y: i.transform[5] ?? 0, w: i.width ?? 0, h });
  });
  return out;
}

/** Items on one baseline -> a row sorted by x, rows top to bottom */
function toRows(items: PdfItem[]): PdfItem[][] {
  const sorted = items.slice().sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: PdfItem[][] = [];
  sorted.forEach((item) => {
    const row = rows[rows.length - 1];
    const first = row?.[0];
    const tolerance = Math.max(2, Math.min(item.h || 8, first?.h || 8) / 2);
    if (row && first && Math.abs(first.y - item.y) <= tolerance) row.push(item);
    else rows.push([item]);
  });
  rows.forEach((row) => row.sort((a, b) => a.x - b.x));
  return rows;
}

/** One page's items -> lines in reading order: top to bottom, a left column before the right one (pdf-columns.ts) */
export function pageLines(items: PdfItem[], page: number): Line[] {
  const out: Line[] = [];
  regions(toRows(items.filter((i) => i.str.trim()))).forEach((region) => toRows(region.items).forEach((row) => {
    let text = '';
    let end = -Infinity;
    let h = 0;
    const cells: string[] = [''];
    const spans: Array<[number, number]> = [];
    row.forEach((item) => {
      const size = item.h || 8;
      const gap = item.x - end;
      if (text && gap > size * 2 && item.str.trim()) cells.push('');
      if (spans.length < cells.length) spans.push([item.x, item.x + item.w]); else { const sp = spans[spans.length - 1]; if (sp) sp[1] = Math.max(sp[1], item.x + item.w); }
      if (text && gap > size * 0.15 && !text.endsWith(' ') && !item.str.startsWith(' ')) { text += ' '; cells[cells.length - 1] += ' '; }
      text += item.str;
      cells[cells.length - 1] += item.str;
      end = Math.max(end, item.x + item.w);
      h = Math.max(h, item.h);
    });
    const x = row[0]?.x ?? 0;
    const line: Line = { text: text.replace(/\s+/g, ' ').trim(), x, y: row[0]?.y ?? 0, w: end - x, h, page };
    const parts = cells.map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (parts.length > 1) { line.cells = parts; if (spans.length === parts.length) line.spans = spans.map(([a, b]) => [a, b - a]); }
    if (region.until !== undefined) line.until = region.until;
    out.push(line);
  }));
  return out;
}

/** The font height that carries the most characters: the body text */
export function bodyHeight(lines: Line[]): number {
  const chars = new Map<number, number>();
  lines.forEach((l) => {
    const k = Math.round(l.h * 2) / 2;
    chars.set(k, (chars.get(k) ?? 0) + l.text.length);
  });
  let best = 0;
  let most = -1;
  chars.forEach((n, h) => { if (n > most) { most = n; best = h; } });
  return best || 10;
}

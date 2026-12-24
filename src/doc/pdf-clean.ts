/// <reference lib="esnext" />
// Cleanup rules of PDF lines (pure, plan section 2): running headers, footers, page numbers and watermark lines go,
// lines become paragraphs and headings, the outline becomes chapters
import { isLeftOf, type Block, type Chapter } from './model';
import type { Line } from './pdf-lines';
import { isFormulaLine, linesBox, TRAILING_LABEL, withoutLabel } from './pdf-formula';
import { joinLines, normalizeChars } from './text';

const DOMAIN = /\b[\w-]+\.(com|org|net|ru|io|info|me|biz)\b/i;
const EQUATION_LABEL = /^\(\d+(\.\d+)*\)$/;
const CAPTION = /^(figure|fig\.|table|exhibit|рис\.|рисунок|таблица|табл\.)\s*\d/i;
const SENTENCE_END = /[.!?…:"»”')\]]$/;
// Unicode letter classes need the u flag; built with new RegExp because the owner's IDE checks files as ES5, where a
// /.../u literal is an error (TS1501)
const NOT_WORD = new RegExp('[^\\p{L}\\p{N}]+', 'gu');

/** Text of a line with digits folded, so "Page 12" and "Page 13" count as one repeated line */
const shape = (s: string) => s.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
export const titleKey = (s: string) => s.toLowerCase().replace(NOT_WORD, ' ').trim();

/**
 * Removes running headers, footers, page numbers and watermark lines. A line goes when it is not taller than the body
 * text, is not an outline title (real headings like "Notes" repeat too) and either is a bare page number in the top or
 * bottom band, or repeats on at least max(4, 2% of pages) pages AND sits in the top or bottom 8% band or looks like a
 * domain name (a watermark)
 */
export function dropRepeated(pages: Line[][], heights: number[], body: number, protect: Set<string>): Line[][] {
  const seen = new Map<string, number>();
  pages.forEach((lines) => {
    const once = new Set<string>();
    lines.forEach((l) => once.add(shape(l.text)));
    once.forEach((k) => seen.set(k, (seen.get(k) ?? 0) + 1));
  });
  const min = Math.max(4, Math.ceil(pages.length * 0.02));
  return pages.map((lines, i) => {
    const height = heights[i] ?? 792;
    return lines.filter((l) => {
      if (l.h > body * 1.05 || protect.has(titleKey(l.text))) return true;
      const band = l.y > height * 0.92 || l.y < height * 0.08;
      if (band && /^[\divxlc\s.\-–—]+$/i.test(l.text) && l.text.length <= 12) return false;
      const repeated = (seen.get(shape(l.text)) ?? 0) >= min;
      return !(repeated && (band || DOMAIN.test(l.text)));
    });
  });
}

/** A table row: 2 or more cells, short on average (a sentence with one wide gap is not a row) */
const isRow = (l: Line | undefined): boolean => !!l?.cells && l.cells.length >= 2 && l.cells.join('').length / l.cells.length <= 30;
const rowText = (cells: string[]): string => cells.map((c) => c.replace(/[.,;:]+$/, '')).join(', ');

/** Runs of 3 or more consecutive table rows on a page: start index -> end index (exclusive) */
export function tableRuns(lines: Line[]): Map<number, number> {
  const runs = new Map<number, number>();
  for (let i = 0; i < lines.length;) {
    let j = i;
    while (isRow(lines[j])) j += 1;
    if (j - i >= 3) runs.set(i, j);
    i = Math.max(j, i + 1);
  }
  return runs;
}

/** Where a block is: the place of its first line */
const placeOf = (l: Line): Pick<Block, 'page' | 'y' | 'until'> => (l.until === undefined ? { page: l.page, y: l.y } : { page: l.page, y: l.y, until: l.until });

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

/**
 * Lines of all pages -> blocks. A new paragraph starts where the gap to the line above is over 1.25 x the usual gap
 * of the page, or the font changes between body and heading size; a paragraph goes on across a page or column break when
 * its last line does not end a sentence. A line at least 1.25 x the body height is a heading (consecutive heading lines
 * join); a lone "(1.9)" is an equation label; "Figure 1.2 ..." a caption; 3 or more rows of short cells a table.
 * A caption goes on over its next lines while they keep its spacing and, set in a font other than the body's, its font
 * height, or, in the body font, until it ends a sentence (owner 2026-12-03: "Figure 1.7 ... of the particle" lost its
 * "over 1,000 steps." to the next paragraph). A formula line (pdf-formula.ts) starts an equation block, the next formula
 * lines close below join it, and a label "(1.3)" beside it becomes its number (owner 2026-12-03: formulas as pictures)
 */
export function toBlocks(pages: Line[][], body: number): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null; // the paragraph that may go on
  const close = () => { open = null; };
  pages.forEach((lines) => {
    const gaps: number[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const a = lines[i - 1];
      const b = lines[i];
      if (a && b && Math.abs(a.h - body) < 1 && Math.abs(b.h - body) < 1) gaps.push(a.y - b.y);
    }
    const usual = median(gaps.filter((g) => g > 0)) || body * 1.2;
    const runs = tableRuns(lines);
    let tableEnd = -1;
    lines.forEach((line, i) => {
      if (i < tableEnd) return;
      const run = runs.get(i);
      if (run !== undefined) {
        const rows = lines.slice(i, run).map((l) => rowText((l.cells ?? []).map(normalizeChars)));
        blocks.push({ kind: 'table', text: rows.join('. ') + '.', ...placeOf(line) });
        tableEnd = run;
        close();
        return;
      }
      const text = normalizeChars(line.text);
      if (!text) return;
      // the top of the next column follows the bottom of the one before it the way a new page does
      const above = i > 0 ? lines[i - 1] : undefined;
      const prev = above && line.y - above.y <= body ? above : undefined;
      const heading = line.h >= body * 1.25;
      const lastBlock = blocks[blocks.length - 1];
      const near = (b: Block | undefined): b is Block => !!b && b.kind === 'equation' && b.page === line.page
        && (b.box ? line.y >= b.box.y1 - body && line.y <= b.box.y2 + body : Math.abs((b.y ?? 0) - line.y) < body * 1.5);
      if (EQUATION_LABEL.test(text)) {
        // the number of the formula just before, on its baseline
        if (near(lastBlock) && lastBlock.formula !== undefined && !lastBlock.text) { lastBlock.text = text.slice(1, -1); return; }
        blocks.push({ kind: 'equation', text: text.slice(1, -1), ...placeOf(line) });
        return; // an equation label sits inside a paragraph: the paragraph goes on after it
      }
      if (!heading && isFormulaLine(text)) {
        const label = TRAILING_LABEL.exec(text)?.[1] ?? '';
        const own = withoutLabel(line);
        const box = linesBox([own]);
        const ftext = own === line ? text : normalizeChars(own.text);
        // a number that came first (a little higher on the same baseline), or the formula's next line
        const into = near(lastBlock) && (lastBlock.formula === undefined || ((open as Block | null) === lastBlock && prev && prev.y - line.y <= Math.max(usual, line.h) * 1.6)) ? lastBlock : null;
        if (into) {
          into.formula = into.formula === undefined ? ftext : into.formula + '\n' + ftext;
          const b = into.box;
          into.box = b ? { x1: Math.min(b.x1, box.x1), y1: Math.min(b.y1, box.y1), x2: Math.max(b.x2, box.x2), y2: Math.max(b.y2, box.y2) } : box;
          if (!into.text && label) into.text = label;
          open = into;
          return;
        }
        open = { kind: 'equation', text: label, formula: ftext, ...placeOf(line), box };
        blocks.push(open);
        return;
      }
      const last: Block | null = open;
      if (heading) {
        if (last && last.kind === 'h' && prev && prev.h >= body * 1.25) { last.text = joinLines(last.text, text); return; }
        open = { kind: 'h', text, ...placeOf(line) };
        blocks.push(open);
        return;
      }
      const gap = prev ? prev.y - line.y : 0;
      if (last && last.kind === 'caption' && prev && gap <= usual * 1.25 && !CAPTION.test(text)) {
        const ownFont = Math.abs(prev.h - body) >= 0.5;
        if (ownFont ? Math.abs(line.h - prev.h) < 0.5 : !SENTENCE_END.test(last.text)) { last.text = joinLines(last.text, text); return; }
      }
      const newPara = !last || last.kind !== 'p'
        || (prev ? gap > usual * 1.25 || prev.h >= body * 1.25 : SENTENCE_END.test(last.text));
      if (newPara || CAPTION.test(text)) {
        open = { kind: CAPTION.test(text) ? 'caption' : 'p', text, ...placeOf(line) };
        blocks.push(open);
        return;
      }
      last.text = joinLines(last.text, text);
    });
    const tail: Block | null = open;
    if (tail && (tail.kind === 'h' || tail.kind === 'caption')) close();
  });
  return blocks;
}

/** x: the left edge the entry points at, when it names one */
export type OutlineEntry = { title: string; page: number; y: number | null; x?: number; level: 1 | 2 };

const SKIP_TITLES = /^(contents|table of contents|index|subject index|references|bibliography|glossary|copyright|about the author|about the publisher|license agreement|end user license agreement|eula|acknowledg(e)?ments|содержание|оглавление|указатель|предметный указатель|литература|список литературы|библиография|глоссарий|благодарности)$/;

/** Chapters nobody wants read aloud by default (owner Q6 of 2026-12-02: skipped with a switch) */
export function skipByTitle(title: string): boolean {
  return SKIP_TITLES.test(titleKey(title)) || /\b(license agreement|copyright)\b/i.test(title);
}

/**
 * Outline entries (already resolved to a page and a y) -> chapters: each starts at the first block on its page at or
 * below its y (blocks carry page and y), the left column left out when the entry points into the right one. Pages before
 * the first entry become a skipped front part
 */
export function chaptersFromOutline(entries: OutlineEntry[], blocks: Block[], front: string): Chapter[] {
  const out: Chapter[] = [];
  entries.forEach((e) => {
    let start = blocks.findIndex((b) => (b.page ?? 0) > e.page || ((b.page ?? 0) === e.page && (e.y === null || ((b.y ?? 0) <= e.y + 2 && !isLeftOf(b, e.x)))));
    if (start < 0) return;
    // the heading block that carries the entry's own title is the start, when it sits right there
    const key = titleKey(e.title);
    for (let i = start; i < Math.min(blocks.length, start + 3); i += 1) {
      if (titleKey(blocks[i]?.text ?? '').startsWith(key.slice(0, 20)) && key) { start = i; break; }
    }
    if (out.some((c) => c.start === start && c.level <= e.level)) return;
    out.push({ title: e.title.trim(), start, level: e.level, skip: skipByTitle(e.title) });
  });
  out.sort((a, b) => a.start - b.start);
  if (out.length && (out[0]?.start ?? 0) > 0) out.unshift({ title: front, start: 0, level: 1, skip: true });
  return out;
}

/** A scan: most pages have no text layer */
export function looksScanned(charsPerPage: number[]): boolean {
  if (!charsPerPage.length) return false;
  const empty = charsPerPage.filter((n) => n < 20).length;
  return empty / charsPerPage.length > 0.8;
}

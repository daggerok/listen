/// <reference lib="esnext" />
// Formula lines of a PDF (pure; owner 2026-12-03: "definitely better to simply show formulas as pictures with only some
// small amount of text and not to translate it"). A formula line has a relation sign and math operators and few real
// words ("Long call P/L = max(0, S − K) − C", "100 shares · (($105 − $105) − $1) = −$100;"); a sentence with an
// equals sign has many words. Such lines become a formula block shown as a picture cut from the page, spoken as
// "Formula 1.3" and never translated
import type { Line } from './pdf-lines';

const RELATION = /[=≈≤≥<>≠]/;
const OPERATOR = /[−+×·÷^*/]|\b(max|min|log|ln|exp|sqrt|abs)\s*\(/i;
const LONG_WORD = new RegExp('\\p{L}{4,}', 'gu');
const SENTENCE_INSIDE = new RegExp('[.!?]\\s+\\p{Lu}\\p{Ll}', 'u');
/** "(1.3)" at the end of a line: the formula's number */
export const TRAILING_LABEL = /\s*\((\d+(?:\.\d+)*)\)$/;

export function isFormulaLine(text: string): boolean {
  const t = text.replace(TRAILING_LABEL, '').trim();
  if (!t || t.length > 140 || !RELATION.test(t) || !OPERATOR.test(t) || SENTENCE_INSIDE.test(t)) return false;
  return (t.match(LONG_WORD) ?? []).length <= 3;
}

/** A line without its number cell: "Long call P/L = ... (1.3)" with the number far right -> the formula's own extent
 * and text (the number is then shown beside the picture) */
export function withoutLabel(line: Line): Line {
  const cells = line.cells ?? [];
  const spans = line.spans ?? [];
  const last = cells[cells.length - 1] ?? '';
  const span = spans[spans.length - 2];
  if (cells.length < 2 || spans.length !== cells.length || !/^\(\d+(?:\.\d+)*\)$/.test(last) || !span) return line;
  const first = spans[0] ?? span;
  return { ...line, text: cells.slice(0, -1).join(' '), x: first[0], w: span[0] + span[1] - first[0] };
}

/** The box of some lines on the page (PDF units), a little room around the glyphs: ascent and descent of the font
 * (about 0.9 and 0.25 of its height), so the line above or below stays out */
export function linesBox(lines: Line[]): { x1: number; y1: number; x2: number; y2: number } {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  lines.forEach((l) => {
    x1 = Math.min(x1, l.x);
    x2 = Math.max(x2, l.x + l.w);
    y1 = Math.min(y1, l.y - l.h * 0.28);
    y2 = Math.max(y2, l.y + l.h * 0.92);
  });
  return { x1: x1 - 3, y1: y1 - 1, x2: x2 + 3, y2: y2 + 1 };
}

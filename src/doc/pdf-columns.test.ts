/// <reference types="bun" />
/// <reference lib="esnext" />
// Pages in one and two columns and pages with tables, all made up
import { expect, test } from 'bun:test';
import type { Block } from './model';
import { chaptersFromOutline, toBlocks } from './pdf-clean';
import { placeFigures } from './pdf-images';
import { pageLines, type PdfItem } from './pdf-lines';

const CHAR = 5; // width of a character at 10 pt
const T = (str: string, x: number, y: number, h = 10): PdfItem => ({ str, x, y, w: str.length * CHAR * (h / 10), h });
/** Text wrapped into lines of `cols` characters from (x, y) down */
function wrap(text: string, x: number, y: number, cols: number): PdfItem[] {
  const lines: string[] = [];
  text.split(' ').forEach((w) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + w.length <= cols) lines[lines.length - 1] = last + ' ' + w; else lines.push(w);
  });
  return lines.map((l, i) => T(l, x, y - i * 12));
}
/** The same items word by word, the way some PDFs keep them */
const byWord = (items: PdfItem[]): PdfItem[] => items.flatMap((i) => {
  let at = 0;
  return i.str.split(' ').map((w) => { const item = { ...i, str: w, x: i.x + at * (i.w / i.str.length), w: w.length * (i.w / i.str.length) }; at += w.length + 1; return item; });
});
const read = (items: PdfItem[]) => toBlocks([pageLines(items, 1)], 10).map((b) => [b.kind, b.text]);

const LEFT = 'The market has been studied by many people for a long time and prices change every day for reasons that nobody can name in full, so the reader should not expect a simple rule here and';
const RIGHT = 'should look at the numbers first. In this section we look at how a made-up price moves over a week and what a patient reader can learn from it without any special tools at hand.';

test('two columns are read one after the other, a paragraph goes on in the next column', () => {
  expect(read(wrap(LEFT, 50, 700, 48).concat(wrap(RIGHT, 310, 700, 48)))).toEqual([['p', `${LEFT} ${RIGHT}`]]);
  // narrow columns, once taken for a table and skipped
  expect(read(wrap(LEFT, 50, 700, 26).concat(wrap(RIGHT, 200, 700, 26)))).toEqual([['p', `${LEFT} ${RIGHT}`]]);
  // a narrow gutter, words as items, baselines of the columns 3 pt apart
  expect(read(byWord(wrap(LEFT, 50, 700, 48).concat(wrap(RIGHT, 300, 697, 48))))).toEqual([['p', `${LEFT} ${RIGHT}`]]);
});

test('a title and an abstract over the columns come first, a wide line below them last', () => {
  const abstract = 'This page is made up. It has an abstract that goes over the whole width of the page above two columns of text and it ends on a short line.';
  const foot = 'A closing remark goes over the whole width of the page again, below both of the columns of it.';
  const page = [T('A Made-up Paper', 180, 760, 16)].concat(wrap(abstract, 50, 730, 98), wrap(LEFT + ' ends.', 50, 680, 48), wrap(RIGHT, 310, 680, 48), [T(foot, 50, 600)]);
  expect(read(page)).toEqual([['h', 'A Made-up Paper'], ['p', abstract], ['p', `${LEFT} ends.`], ['p', RIGHT], ['p', foot]]);
});

test('one column stays as it was, by lines and by words', () => {
  const text = `${LEFT} ${RIGHT}`;
  expect(read(wrap(text, 50, 700, 98))).toEqual([['p', text]]);
  expect(read(byWord(wrap(text, 50, 700, 98)))).toEqual([['p', text]]);
});

test('a table is not two columns: short cells, words, rows among full lines', () => {
  const rows = (cells: string[][], y: number) => cells.flatMap((r, i) => r.map((c, k) => T(c, 50 + k * 200, y - i * 12)));
  const words = [['Name of the company', 'Country of the office'], ['First Made-up Bank', 'Portugal, Lisbon'], ['Second Made-up Shop', 'Norway, Oslo'], ['Third Made-up Farm', 'Chile, Santiago']];
  expect(read(rows(words, 700)).map((b) => b[0])).toEqual(['table']);
  const numbers = [['Strike', 'Delta'], ['100', '0.50'], ['110', '0.30'], ['120', '0.10']];
  expect(read(wrap(LEFT + ' ends.', 50, 700, 98).concat(rows(numbers, 640), wrap(RIGHT, 50, 570, 98)))).toEqual([
    ['p', `${LEFT} ends.`], ['table', 'Strike, Delta. 100, 0.50. 110, 0.30. 120, 0.10.'], ['p', RIGHT],
  ]);
});

test('a table with cells of several lines is not two columns, short lines around it do not make it one', () => {
  const cell = (lines: string[], x: number, y: number) => lines.map((l, i) => T(l, x, y - i * 12));
  const row = (y: number, vix: string, all: string, a: string, b: string, tail: string) => [T(vix, 50, y), T(all, 110, y)].concat(cell([a, tail], 200, y), cell([b, tail], 340, y));
  const table = (tail: string) => [
    cell(['VIX', 'Level'], 50, 620), cell(['Maximum', 'Portfolio', 'Allocation'], 110, 620), cell(['Minimum Undefined', 'Risk Allocation'], 200, 620), cell(['Maximum Defined', 'Risk Allocation'], 340, 620),
    row(570, '20', '$30,000', '$22,500 ($7,000 max', '$7,500 ($5,000 max', tail), row(540, '40', '$50,000', '$37,500 ($7,000 max', '$12,500 ($5,000 max', tail),
  ].flat();
  const text = wrap(`${LEFT} ends as shown in the made-up table below.`, 50, 700, 90);
  const after = wrap(RIGHT, 50, 490, 90).concat(['1. The goal of a trade.', '2. The size of it.', 'and the rest of that.', '3. The price of it.'].map((s, i) => T(s, 50, 430 - i * 20)));
  ['BPR per trade)', 'for one trade)'].forEach((tail) => {
    const blocks = read(text.concat(table(tail), after));
    expect(blocks.filter((b) => b[0] === 'table').length).toBe(1);
    expect(blocks.find((b) => b[0] === 'table')?.[1]).toContain('20, $30,000, $22,500 ($7,000 max, $7,500 ($5,000 max');
  });
});

test('a table inside one of two columns stays a table', () => {
  const table = [['Strike', 'Delta'], ['100', '0.50'], ['110', '0.30']].flatMap((r, i) => [T(r[0] ?? '', 310, 600 - i * 12), T(r[1] ?? '', 450, 600 - i * 12)]);
  const page = wrap(`${LEFT} ends. ${LEFT} ends.`, 50, 700, 48).concat(wrap(RIGHT, 310, 700, 48), table);
  expect(read(page)).toEqual([['p', `${LEFT} ends. ${LEFT} ends.`], ['p', RIGHT], ['table', 'Strike, Delta. 100, 0.50. 110, 0.30.']]);
});

test('an outline entry and a picture of the right column are placed there', () => {
  const page = wrap(LEFT + ' ends.', 50, 700, 48).concat(wrap(LEFT + ' stops.', 50, 620, 48), [T('Second Part', 310, 700, 14)], wrap(RIGHT, 310, 670, 48));
  const blocks: Block[] = toBlocks([pageLines(page, 1)], 10);
  expect(blocks.map((b) => b.kind)).toEqual(['p', 'p', 'h', 'p']);
  expect(chaptersFromOutline([{ title: 'Second Part', page: 1, y: 712, x: 310, level: 1 }], blocks, 'Front').map((c) => c.start)).toEqual([0, 2]);
  const fig = { img: new Blob(['x']), w: 100, h: 50 };
  placeFigures(blocks, [{ page: 1, top: 690, left: 320, fig }, { page: 1, top: 640, left: 60, fig }]);
  expect(blocks.map((b) => b.figs?.length ?? 0)).toEqual([0, 1, 0, 1]);
});

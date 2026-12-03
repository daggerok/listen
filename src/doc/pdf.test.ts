/// <reference types="bun" />
/// <reference lib="esnext" />
// PDF lines and cleanup rules on made-up pages (never text of a real book)
import { expect, test } from 'bun:test';
import { chaptersFromOutline, dropRepeated, looksScanned, skipByTitle, tableRuns, toBlocks } from './pdf-clean';
import { bodyHeight, pageLines, toPdfItems, type Line } from './pdf-lines';

const L = (text: string, y: number, page: number, h = 10, x = 50): Line => ({ text, x, y, w: text.length * 5, h, page });

test('items on one baseline become one line, left to right', () => {
  const items = toPdfItems([
    { str: 'world', transform: [1, 0, 0, 10, 80, 700], width: 25, height: 10 },
    { str: 'Hello', transform: [1, 0, 0, 10, 50, 700.5], width: 25, height: 10 },
    { str: 'Next line', transform: [1, 0, 0, 10, 50, 686], width: 45, height: 10 },
    { notText: true },
  ]);
  const lines = pageLines(items, 1);
  expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next line']);
  expect(bodyHeight(lines)).toBe(10);
});

test('a line with gaps wider than two font heights keeps its cells; a plain line has none', () => {
  const item = (str: string, x: number, w: number) => ({ str, transform: [1, 0, 0, 10, x, 500], width: w, height: 10 });
  const [row] = pageLines(toPdfItems([item('Strike', 50, 30), item('Delta', 150, 25), item('Put', 250, 15), item('price', 268, 25)]), 1);
  expect(row?.cells).toEqual(['Strike', 'Delta', 'Put price']);
  expect(row?.spans).toEqual([[50, 30], [150, 25], [250, 43]]);
  expect(row?.text).toBe('Strike Delta Put price');
  const [plain] = pageLines(toPdfItems([item('Plain', 50, 25), item('words', 78, 25)]), 1);
  expect(plain?.cells).toBeUndefined();
});

test('3 or more rows of short cells become one table block; 2 rows or a sentence with one wide gap stay text', () => {
  const R = (cells: string[], y: number): Line => ({ ...L(cells.join(' '), y, 1), cells });
  const lines = [L('A paragraph before the table ends here.', 700, 1), R(['Strike', 'Delta'], 680), R(['100', '0.50.'], 668), R(['110', '0.30'], 656), L('Text after it.', 630, 1)];
  expect(Array.from(tableRuns(lines).entries())).toEqual([[1, 4]]);
  expect(toBlocks([lines], 10).map((b) => [b.kind, b.text])).toEqual([
    ['p', 'A paragraph before the table ends here.'], ['table', 'Strike, Delta. 100, 0.50. 110, 0.30.'], ['p', 'Text after it.'],
  ]);
  expect(tableRuns([R(['a', 'b'], 700), R(['c', 'd'], 688), L('x', 676, 1)]).size).toBe(0);
  const long = 'a sentence that is far too long to be a table cell at all, really';
  expect(tableRuns([R([long, 'x'], 700), R([long, 'y'], 688), R([long, 'z'], 676)]).size).toBe(0);
});

test('running headers, page numbers and a watermark go; a repeated real heading stays', () => {
  const pages: Line[][] = [];
  for (let p = 1; p <= 6; p += 1) {
    pages.push([
      L('My Book Title', 770, p),
      L('Notes', 600, p, 16),
      L(`Body text of page ${p}.`, 500, p),
      L('Downloaded from example.com', 300 + p, p),
      L(String(p), 20, p),
    ]);
  }
  const out = dropRepeated(pages, pages.map(() => 792), 10, new Set(['notes']));
  expect(out[0]?.map((l) => l.text)).toEqual(['Notes', 'Body text of page 1.']);
});

test('lines become paragraphs, headings, equation labels and captions; a paragraph goes on across a page', () => {
  const pages: Line[][] = [
    [
      L('Chapter One', 700, 1, 16),
      L('The first paragraph starts here and', 670, 1),
      L('ends on this line.', 658, 1),
      L('A second paragraph is after a bigger gap and', 640, 1),
      L('(1.2)', 628, 1),
      L('goes on to the next page without a full stop', 616, 1),
    ],
    [
      L('and ends here.', 700, 2),
      L('Figure 1.1 A made-up chart', 650, 2),
    ],
  ];
  const blocks = toBlocks(pages, 10);
  expect(blocks.map((b) => [b.kind, b.text])).toEqual([
    ['h', 'Chapter One'],
    ['p', 'The first paragraph starts here and ends on this line.'],
    ['p', 'A second paragraph is after a bigger gap and goes on to the next page without a full stop and ends here.'],
    ['equation', '1.2'], // a label inside a paragraph comes after it: the paragraph is read whole
    ['caption', 'Figure 1.1 A made-up chart'],
  ]);
});

test('a caption keeps its next lines: own font until the font changes, body font until a sentence ends', () => {
  const blocks = toBlocks([[
    L('Some body text sits above the picture and', 700, 1),
    L('ends here.', 688, 1),
    L('Figure 1.7 The spread of a made-up particle', 640, 1),
    L('over 1,000 steps.', 628, 1),
    L('As the next paragraph says, the steps are small.', 610, 1),
    L('Figure 1.3 (a) A made-up histogram with unfair', 560, 1, 8),
    L('dice. (b) Another one with fair dice.', 550, 1, 8),
    L('Body text goes on right after the caption.', 538, 1),
  ]], 10);
  expect(blocks.map((b) => [b.kind, b.text])).toEqual([
    ['p', 'Some body text sits above the picture and ends here.'],
    ['caption', 'Figure 1.7 The spread of a made-up particle over 1,000 steps.'],
    ['p', 'As the next paragraph says, the steps are small.'],
    ['caption', 'Figure 1.3 (a) A made-up histogram with unfair dice. (b) Another one with fair dice.'],
    ['p', 'Body text goes on right after the caption.'],
  ]);
});

test('outline entries become chapters; pages before the first one are a skipped front part', () => {
  const blocks = toBlocks([
    [L('Contents', 700, 1, 16), L('Chapter One 3', 680, 1)],
    [L('Chapter One', 700, 2, 16), L('Text one.', 680, 2)],
    [L('Index', 700, 3, 16), L('term, 2', 680, 3)],
  ], 10);
  const chapters = chaptersFromOutline([
    { title: 'Chapter One', page: 2, y: 716, level: 1 },
    { title: 'Index', page: 3, y: 716, level: 1 },
  ], blocks, 'Front matter');
  expect(chapters.map((c) => [c.title, c.start, c.skip])).toEqual([['Front matter', 0, true], ['Chapter One', 2, false], ['Index', 4, true]]);
});

test('skip titles and scans', () => {
  expect(['Contents', 'INDEX', 'Оглавление', 'End User License Agreement', 'References'].every(skipByTitle)).toBe(true);
  expect(skipByTitle('Chapter 1: Indexing')).toBe(false);
  expect(looksScanned([0, 0, 0, 0, 0, 3000])).toBe(true);
  expect(looksScanned([2000, 0, 1500])).toBe(false);
});

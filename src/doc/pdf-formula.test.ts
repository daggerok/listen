/// <reference types="bun" />
/// <reference lib="esnext" />
// Formula lines on made-up pages (never text of a real book)
import { expect, test } from 'bun:test';
import { isFormulaLine, linesBox, withoutLabel } from './pdf-formula';
import { toBlocks } from './pdf-clean';
import type { Line } from './pdf-lines';
import { equationLine } from '../app/speakable';

const L = (text: string, y: number, h = 10, x = 50): Line => ({ text, x, y, w: text.length * 5, h, page: 1 });

test('isFormulaLine: a relation, an operator and few words', () => {
  expect(isFormulaLine('Long call P/L = max(0, S − K) − C')).toBe(true);
  expect(isFormulaLine('Long put P/L = max(0, K − S) − P (1.4)')).toBe(true);
  expect(isFormulaLine('100 shares · (($105 − $105) − $1) = −$100;')).toBe(true);
  expect(isFormulaLine('E = mc^2')).toBe(true);
  expect(isFormulaLine('Short call P/L: +$100.')).toBe(false); // no relation: read as text
  expect(isFormulaLine('For instance, max(0, 1) equals 1 while max(0, −1) equals 0.')).toBe(false);
  expect(isFormulaLine('where the value x = 5 is chosen because the market usually moves this way')).toBe(false);
  expect(isFormulaLine('Цена = 5 + 3. Потом рынок вырос.')).toBe(false);
});

const round = (b: Record<string, number>) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v * 10) / 10]));

test('linesBox: the lines with the font\'s ascent and descent and a little room', () => {
  expect(round(linesBox([L('a = b + c', 700), L('d = e − f', 686)]))).toEqual({ x1: 47, y1: 682.2, x2: 98, y2: 710.2 });
});

test('withoutLabel: the number cell far right is left out of the formula', () => {
  const line: Line = { ...L('Long call P/L = max(0, S − K) − C (1.3)', 676, 10, 120), cells: ['Long call P/L = max(0, S − K) − C', '(1.3)'], spans: [[120, 170], [480, 20]] };
  const own = withoutLabel(line);
  expect([own.text, own.x, own.w]).toEqual(['Long call P/L = max(0, S − K) − C', 120, 170]);
  expect(withoutLabel(L('a = b + c', 700))).toEqual(L('a = b + c', 700));
});

test('toBlocks: formula lines become equation blocks with their number; the paragraph around them is split', () => {
  const blocks = toBlocks([[
    L('Profit and loss are given by the following equations:', 700),
    L('Long call P/L = max(0, S − K) − C', 676, 10, 120),
    L('(1.3)', 676.5, 10, 480),
    L('Long put P/L = max(0, K − S) − P (1.4)', 652, 10, 120),
    L('where the max function outputs the larger value.', 628),
  ]], 10);
  expect(blocks.map((b) => [b.kind, b.text, b.formula ?? null])).toEqual([
    ['p', 'Profit and loss are given by the following equations:', null],
    ['equation', '1.3', 'Long call P/L = max(0, S − K) − C'],
    ['equation', '1.4', 'Long put P/L = max(0, K − S) − P (1.4)'],
    ['p', 'where the max function outputs the larger value.', null],
  ]);
  expect(round(blocks[1]?.box ?? {})).toEqual({ x1: 117, y1: 672.2, x2: 288, y2: 686.2 });
});

test('toBlocks: a number printed first joins the formula on its line; close formula lines join', () => {
  const blocks = toBlocks([[
    L('Text before.', 700),
    L('(2.1)', 677, 10, 480),
    L('a = b + c', 676, 10, 120),
    L('d = e − f', 664, 10, 120),
    L('Text after.', 640),
  ]], 10);
  expect(blocks.map((b) => [b.kind, b.text, b.formula ?? null])).toEqual([
    ['p', 'Text before.', null], ['equation', '2.1', 'a = b + c\nd = e − f'], ['p', 'Text after.', null],
  ]);
});

test('equationLine: a formula without a number is "Formula."', () => {
  expect(equationLine('', 'en')).toBe('Formula.');
  expect(equationLine('', 'ru')).toBe('Формула.');
});

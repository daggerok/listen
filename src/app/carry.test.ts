/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import type { Block, Extracted } from '../doc/model';
import { blockMap, carryPos, carryTexts, earlierCopy, sameBook } from './carry';
import type { DocMeta } from './library';

const p = (text: string, kind: Block['kind'] = 'p'): Block => ({ kind, text });
// before: a caption cut after its first line, its second line a paragraph of its own
const old = [p('Chapter', 'h'), p('One.'), p('Figure 1. A made-up', 'caption'), p('chart.'), p('Two.'), p('Three.')];
const now = [p('Chapter', 'h'), p('One.'), p('Figure 1. A made-up chart.', 'caption'), p('Two.'), p('Three.')];

describe('blockMap', () => {
  test('finds unchanged blocks at their new index, changed ones are -1', () => {
    expect(blockMap(old, now)).toEqual([0, 1, -1, -1, 3, 4]);
  });
  test('equal blocks pair up in order, the kind counts', () => {
    expect(blockMap([p('A'), p('A'), p('A', 'h')], [p('A', 'h'), p('A'), p('A')])).toEqual([1, 2, 0]);
  });
});

describe('carryPos', () => {
  const map = blockMap(old, now);
  test('the same sentence of a block found again', () => {
    expect(carryPos({ block: 5, sent: 2 }, map)).toEqual({ block: 4, sent: 2 });
  });
  test('a changed block -> the start of the nearest found block before it', () => {
    expect(carryPos({ block: 3, sent: 0 }, map)).toEqual({ block: 1, sent: 0 });
  });
  test('nothing found before it, or no place -> null', () => {
    expect(carryPos({ block: 0, sent: 0 }, [-1, 0])).toBeNull();
    expect(carryPos(null, map)).toBeNull();
  });
});

describe('carryTexts', () => {
  test('translations move with their blocks, the rest is untranslated', () => {
    expect(carryTexts(['Глава', 'Один.', 'Рисунок 1.', 'диаграмма.', null, 'Три.'], blockMap(old, now), now.length))
      .toEqual(['Глава', 'Один.', null, null, 'Три.']);
  });
});

describe('sameBook and earlierCopy', () => {
  test('most blocks found -> the same book; few or none -> another one', () => {
    expect(sameBook([0, 1, 2, 3, -1])).toBe(true);
    expect(sameBook([0, 1, 2, -1, -1])).toBe(true);
    expect(sameBook([0, -1, -1, 3, -1])).toBe(false);
    expect(sameBook([])).toBe(false);
  });
  test('the earlier copy has the same title, type and pages and another id', () => {
    const meta = (id: string, title: string, pages?: number): DocMeta => ({ id, title, lang: 'en', type: 'pdf', size: 1, addedAt: 0, openedAt: 0, pos: null, progress: 0, skips: {}, ...(pages ? { pages } : {}) });
    const doc: Extracted = { title: 'Book', name: 'book.pdf', type: 'pdf', lang: 'en', blocks: now, chapters: [], pages: 9 };
    const list = [meta('new', 'Book', 9), meta('x', 'Other', 9), meta('y', 'Book', 8), meta('old', 'Book', 9)];
    expect(earlierCopy(list, doc, 'new')?.id).toBe('old');
    expect(earlierCopy(list.slice(0, 3), doc, 'new')).toBeUndefined();
  });
  test('a pasted text or a text file has no earlier copy, whatever its title', () => {
    (['paste', 'txt'] as const).forEach((type) => {
      const kept: DocMeta = { id: 'old', title: 'Weekly notes', lang: 'en', type, size: 1, addedAt: 0, openedAt: 0, pos: null, progress: 0, skips: {} };
      const doc: Extracted = { title: 'Weekly notes', name: 'notes.txt', type, lang: 'en', blocks: now, chapters: [] };
      expect(earlierCopy([kept], doc, 'new')).toBeUndefined();
    });
  });
});

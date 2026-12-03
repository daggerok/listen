/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { coverHue, coverLetter, heroOf } from './home';
import type { DocMeta } from './library';

const meta = (id: string): DocMeta => ({ id, title: id, lang: 'en', type: 'paste', size: 1, addedAt: 0, openedAt: 0, pos: { block: 0, sent: 0 }, progress: 0, skips: {} });

test('the hero is the open text, else the one opened last; the others keep their order', () => {
  const list = [meta('a'), meta('b'), meta('c')];
  expect(heroOf(list, 'b').hero?.id).toBe('b');
  expect(heroOf(list, 'b').rest.map((m) => m.id)).toEqual(['a', 'c']);
  expect(heroOf(list, null).hero?.id).toBe('a');
  expect(heroOf(list, 'gone').hero?.id).toBe('a');
  expect(heroOf(list, null).rest.map((m) => m.id)).toEqual(['b', 'c']);
  expect(heroOf([], 'a')).toEqual({ hero: null, rest: [] });
});

test('a cover keeps its hue and shows the first letter or digit of the title', () => {
  expect(coverHue('d1234abcd')).toBe(coverHue('d1234abcd'));
  expect(coverHue('d1234abcd')).not.toBe(coverHue('d1234abce'));
  ['', 'a', 'd00000000', 'zzzzzzzzzzzz'].forEach((id) => { expect(coverHue(id)).toBeGreaterThanOrEqual(0); expect(coverHue(id)).toBeLessThan(360); });
  expect(coverLetter('  "the quiet harbor"')).toBe('T');
  expect(coverLetter('«тихая гавань»')).toBe('Т');
  expect(coverLetter('2026 report')).toBe('2');
  expect(coverLetter('...')).toBe('·');
});

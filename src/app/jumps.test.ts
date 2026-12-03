/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import type { Block } from '../doc/model';
import { jumpTo } from './jumps';
import { Reading } from './reading';

const P = (text: string): Block => ({ kind: 'p', text });
const H = (text: string): Block => ({ kind: 'h', text });
// blocks: 0 h One, 1 p (2 sentences), 2 equation (skipped: not readable), 3 p, 4 h Two, 5 p (3 sentences), 6 h Three, 7 p
const blocks: Block[] = [H('One'), P('First here. Second here.'), { kind: 'equation', text: '1.1' }, P('Third.'), H('Two'), P('A one. A two. A three.'), H('Three'), P('Last.')];
const chapters = [{ title: 'One', start: 0, level: 1 as const, skip: false }, { title: 'Two', start: 4, level: 1 as const, skip: true }, { title: 'Three', start: 6, level: 1 as const, skip: false }];
const reading = () => new Reading({ title: 'T', lang: 'en', blocks, chapters }, { equations: 'skip' });

test('a paragraph forward: the start of the next readable block, null after the last one', () => {
  const r = reading();
  expect(jumpTo(r, { block: 1, sent: 0 }, 'paragraph-next')).toEqual({ block: 3, sent: 0 });
  expect(jumpTo(r, { block: 1, sent: 1 }, 'paragraph-next')).toEqual({ block: 3, sent: 0 });
  expect(jumpTo(r, { block: 3, sent: 0 }, 'paragraph-next')).toEqual({ block: 4, sent: 0 });
  expect(jumpTo(r, { block: 7, sent: 0 }, 'paragraph-next')).toBeNull();
});

test('a paragraph back: the start of this one first, then the readable one before, null at the very start', () => {
  const r = reading();
  expect(jumpTo(r, { block: 5, sent: 2 }, 'paragraph-back')).toEqual({ block: 5, sent: 0 });
  expect(jumpTo(r, { block: 5, sent: 0 }, 'paragraph-back')).toEqual({ block: 4, sent: 0 });
  expect(jumpTo(r, { block: 3, sent: 0 }, 'paragraph-back')).toEqual({ block: 1, sent: 0 });
  expect(jumpTo(r, { block: 0, sent: 0 }, 'paragraph-back')).toBeNull();
});

test('a chapter forward: the first sentence of the next chapter, a skipped one too; null in the last chapter', () => {
  const r = reading();
  expect(jumpTo(r, { block: 1, sent: 1 }, 'chapter-next')).toEqual({ block: 4, sent: 0 });
  expect(jumpTo(r, { block: 5, sent: 1 }, 'chapter-next')).toEqual({ block: 6, sent: 0 });
  expect(jumpTo(r, { block: 7, sent: 0 }, 'chapter-next')).toBeNull();
});

test('a chapter back: the start of this chapter first, then the chapter before, null at the very start', () => {
  const r = reading();
  expect(jumpTo(r, { block: 5, sent: 1 }, 'chapter-back')).toEqual({ block: 4, sent: 0 });
  expect(jumpTo(r, { block: 4, sent: 0 }, 'chapter-back')).toEqual({ block: 0, sent: 0 });
  expect(jumpTo(r, { block: 7, sent: 0 }, 'chapter-back')).toEqual({ block: 6, sent: 0 });
  expect(jumpTo(r, { block: 0, sent: 0 }, 'chapter-back')).toBeNull();
});

test('a text without chapters: a chapter back is its beginning, a chapter forward goes nowhere', () => {
  const r = new Reading({ title: 'T', lang: 'en', blocks: [P('One. Two.'), P('Three.')], chapters: [] }, { equations: 'skip' });
  expect(jumpTo(r, { block: 1, sent: 0 }, 'chapter-back')).toEqual({ block: 0, sent: 0 });
  expect(jumpTo(r, { block: 0, sent: 0 }, 'chapter-back')).toBeNull();
  expect(jumpTo(r, { block: 0, sent: 0 }, 'chapter-next')).toBeNull();
});

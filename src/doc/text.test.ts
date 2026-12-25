/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { chaptersOfBlocks, decodeText, detectEncoding, joinLines, normalizeChars, plainToBlocks } from './text';

const cp1251 = (s: string) => Uint8Array.from(Array.from(s).map((c) => { const k = c.charCodeAt(0); return k >= 0x410 && k <= 0x44f ? k - 0x410 + 0xc0 : k; }));

test('encodings: BOM, UTF-8, windows-1251, Latin fallback', () => {
  expect(detectEncoding(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBe('utf-8');
  expect(detectEncoding(new Uint8Array([0xff, 0xfe, 0x41, 0]))).toBe('utf-16le');
  expect(detectEncoding(new TextEncoder().encode('Привет, мир'))).toBe('utf-8');
  const ru = cp1251('Это обычный русский текст в старой кодировке, его надо прочитать правильно.');
  expect(detectEncoding(ru)).toBe('windows-1251');
  expect(decodeText(ru)).toBe('Это обычный русский текст в старой кодировке, его надо прочитать правильно.');
  expect(detectEncoding(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe('windows-1252');
  expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, 0x48, 0x69]))).toBe('Hi');
});

test('UTF-8 with a broken byte stays UTF-8, a cut tail too', () => {
  const good = Array.from(new TextEncoder().encode('Привет, это обычный русский текст.'));
  const broken = new Uint8Array([...good.slice(0, 10), 0xff, ...good.slice(10), 0xd0]);
  expect(detectEncoding(broken)).toBe('utf-8');
  expect(decodeText(broken)).toContain('обычный русский текст.');
});

test('lines join: a word broken by a hyphen is glued, a real compound stays', () => {
  expect(joinLines('the vola-', 'tility of')).toBe('the volatility of');
  expect(joinLines('a well-', 'Known')).toBe('a well- Known');
  expect(joinLines('end.', 'Next')).toBe('end. Next');
  expect(normalizeChars('ofﬁce soft­hyphen')).toBe('office softhyphen');
});

test('plain text: blank lines split paragraphs, hard-wrapped lines are unwrapped, headings found', () => {
  const wrapped = [
    'Chapter 1',
    '',
    'This is a long line of a book that was wrapped at a fixed width by',
    'an old text editor, so every line is about the same length as the',
    'one before it and the paragraph has to be glued back into one.',
    '',
    'Short line one',
    'Short line two',
  ].join('\r\n');
  const blocks = plainToBlocks(wrapped);
  expect(blocks.map((b) => b.kind)).toEqual(['h', 'p', 'p', 'p']);
  expect(blocks[1]?.text).toBe('This is a long line of a book that was wrapped at a fixed width by an old text editor, so every line is about the same length as the one before it and the paragraph has to be glued back into one.');
  expect(plainToBlocks('# Title\n\nText.')[0]).toEqual({ kind: 'h', text: 'Title' });
  expect(plainToBlocks('   \n\n  ')).toEqual([]);
});

test('chapters of plain text: chapter headings, else parts', () => {
  const blocks = plainToBlocks('Intro text.\n\nChapter 1\n\nOne.\n\nChapter 2\n\nTwo.');
  expect(chaptersOfBlocks(blocks, (n) => `Part ${n}`).map((c) => [c.title, c.start])).toEqual([['Part 0', 0], ['Chapter 1', 1], ['Chapter 2', 3]]);
  const many = Array.from({ length: 320 }, (_, i) => ({ kind: 'p' as const, text: `P${i}.` }));
  expect(chaptersOfBlocks(many, (n) => `Part ${n}`).map((c) => c.start)).toEqual([0, 150, 300]);
});

test('a paragraph wrapped on two lines is one paragraph; two lines of their own stay two', () => {
  const texts = (s: string) => plainToBlocks(s).map((b) => b.text);
  expect(texts('"I will not wait here for the whole night," said the old\nman, and he closed the door behind him.'))
    .toEqual(['"I will not wait here for the whole night," said the old man, and he closed the door behind him.']);
  expect(texts('«Я не стану ждать здесь всю ночь», - сказал ста-\nрик и закрыл за собой дверь.')).toEqual(['«Я не стану ждать здесь всю ночь», - сказал старик и закрыл за собой дверь.']);
  // a capital on the second line: the width of the other paragraphs tells
  const long = 'This is a long line of a book that was wrapped at a fixed width by\nan old text editor, so every line is about the same length as the\none before it.';
  const pair = 'They walked along the river the whole evening and talked about old\nJohn and his boat.';
  expect(texts(pair).length).toBe(2);
  expect(texts(`${long}\n\n${pair}`)[1]).toBe('They walked along the river the whole evening and talked about old John and his boat.');
  // not wrapped: room was left on the first line, a list, a dialogue, two long paragraphs with one line break
  expect(texts(`${long}\n\nBuy milk and bread in the shop at the corner\nCall the bank`).length).toBe(3);
  expect(texts(`${long}\n\n— Ты сегодня пойдёшь со мной на реку или останешься дома, как вчера\n— Останусь`).length).toBe(3);
  const para = 'one long paragraph of a text that was never wrapped, '.repeat(4).trim();
  expect(texts(`${para}\n${para}`).length).toBe(2);
});

test('Russian chapter words are headings and give chapters', () => {
  const blocks = plainToBlocks('Глава 1\n\nБыло утро.\n\nГлава вторая. Дорога\n\nБыл день.\n\nЧасть третья\n\nБыл вечер.\n\nЧастью это правда');
  expect(blocks.map((b) => b.kind)).toEqual(['h', 'p', 'h', 'p', 'h', 'p', 'p']);
  expect(chaptersOfBlocks(blocks, (n) => `Part ${n}`).map((c) => c.title)).toEqual(['Глава 1', 'Глава вторая. Дорога', 'Часть третья']);
});

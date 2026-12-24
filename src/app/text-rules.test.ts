/// <reference types="bun" />
/// <reference lib="esnext" />
// Language, sentences, chunks and the spoken form of a sentence
import { expect, test } from 'bun:test';
import { toChunks } from './chunks';
import { blockLang, detectLang } from './lang';
import { mergeSegments, splitSentences } from './sentences';
import { equationLine, speakable } from './speakable';

test('language by script, per block when the block is long enough', () => {
  expect(detectLang('Hello world')).toBe('en');
  expect(detectLang('Привет, мир')).toBe('ru');
  expect(detectLang('12 345')).toBe('other');
  expect(blockLang('Это длинный русский абзац внутри английской книги.', 'en')).toBe('ru');
  expect(blockLang('Да.', 'en')).toBe('en');
});

test('merge rules: abbreviations and initials glue, a lowercase start glues', () => {
  expect(mergeSegments(['Dr. ', 'Smith came. ', 'He sat.'], 'en')).toEqual(['Dr. Smith came.', 'He sat.']);
  expect(mergeSegments(['J. ', 'R. ', 'Tolkien wrote it.'], 'en')).toEqual(['J. R. Tolkien wrote it.']);
  expect(mergeSegments(['См. ', 'рис. ', '5 ниже. ', 'Дальше.'], 'ru')).toEqual(['См. рис. 5 ниже.', 'Дальше.']);
  expect(mergeSegments(['It ended. ', 'then more.'], 'en')).toEqual(['It ended. then more.']);
  expect(mergeSegments(['First. ', 'Second!', '  '], 'en')).toEqual(['First.', 'Second!']);
});

test('sentences with the real segmenter: English and Russian', () => {
  expect(splitSentences('Options are contracts. Dr. Spina explains them, e.g. calls and puts. Fine?', 'en'))
    .toEqual(['Options are contracts.', 'Dr. Spina explains them, e.g. calls and puts.', 'Fine?']);
  expect(splitSentences('Это первое предложение. А. С. Пушкин написал это, т.е. давно. Конец!', 'ru'))
    .toEqual(['Это первое предложение.', 'А. С. Пушкин написал это, т.е. давно.', 'Конец!']);
});

test('a text without punctuation is cut into short pieces, no word is lost; a usual long sentence stays whole', () => {
  const words = Array.from({ length: 961 }, (_, i) => `word${i}`).join(' ');
  const parts = splitSentences(words, 'en');
  expect(parts.length).toBeGreaterThan(20);
  expect(parts.every((p) => p.length <= 250)).toBe(true);
  expect(parts.join(' ')).toBe(words);
  const long = 'Он шёл долго, '.repeat(35).trim() + ' и пришёл.';
  expect(long.length).toBeGreaterThan(450);
  expect(splitSentences(long, 'ru')).toEqual([long]);
});

test('chunks: short stays whole, long is cut at punctuation, then at spaces, never inside a word', () => {
  expect(toChunks('Short one.')).toEqual(['Short one.']);
  const long = 'a'.repeat(100) + ', ' + 'b'.repeat(100) + '; ' + 'c'.repeat(100);
  const parts = toChunks(long, 220);
  expect(parts.every((p) => p.length <= 220)).toBe(true);
  expect(parts.join(' ').replace(/\s/g, '')).toBe(long.replace(/\s/g, ''));
  const words = toChunks('word '.repeat(100), 50);
  expect(words.every((p) => p.length <= 50)).toBe(true);
  expect(words.join(' ')).toBe('word '.repeat(100).trim());
});

test('spoken form: symbols become words in the language of the text', () => {
  expect(speakable('The σ of returns is −5% at most, 10–20 days.', 'en')).toBe('The sigma of returns is minus 5 percent at most, 10 to 20 days.');
  expect(speakable('Дельта Δ, т.е. изменение; №3', 'ru')).toBe('Дельта дельта, то есть изменение; номер 3');
  expect(speakable('a‐b móre', 'en')).toBe('a-b more');
  expect(equationLine('1.9', 'en')).toBe('Equation 1.9.');
  expect(equationLine('1.9', 'ru')).toBe('Формула 1.9.');
});

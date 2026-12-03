/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { NO_WORDS } from './book-words';
import type { BookWords } from './model';
import { WORD_SETS } from './sets/finance-options';
import { mergeWords, parseWordsFile, suggestSets, wordsFile } from './words-file';

const words: BookWords = {
  sets: ['finance-options'],
  terms: [{ en: 'call', one: 'колл', many: 'коллЫ', sayOne: 'кол' }],
  fixes: [{ en: 'option', wrong: 'вариант', right: 'опцион' }],
  say: [{ text: 'П/Л', say: 'прибыль и убыток' }],
};

test('wordsFile and parseWordsFile: a round trip, junk is null, bad entries are left out', () => {
  expect(parseWordsFile(wordsFile(words))).toEqual(words);
  expect(parseWordsFile('not json')).toBeNull();
  expect(parseWordsFile('[1,2]')).toBeNull();
  expect(parseWordsFile('{"kind":"other","terms":[]}')).toBeNull();
  expect(parseWordsFile('{"title":"a book"}')).toBeNull();
  expect(parseWordsFile('{"terms":[{"en":"Put","one":"пут","many":7},{"en":""},null],"say":[{"text":"x"}]}'))
    .toEqual({ sets: [], terms: [{ en: 'put', one: 'пут' }], fixes: [], say: [] });
});

test('mergeWords: sets joined, a loaded term wins, nothing doubled', () => {
  const mine: BookWords = { sets: ['a'], terms: [{ en: 'call', one: 'звонок' }, { en: 'put', one: 'пут' }], fixes: words.fixes, say: [{ text: 'П/Л', say: 'пэ эл' }], asked: ['finance-options'] };
  const out = mergeWords(mine, words);
  expect(out.sets).toEqual(['a', 'finance-options']);
  expect(out.terms.map((t) => t.one)).toEqual(['пут', 'колл']);
  expect(out.fixes).toHaveLength(1);
  expect(out.say).toEqual(words.say);
  expect(out.asked).toEqual(['finance-options']);
});

test('suggestSets: a book dense with options is offered the set once, a novel is not', () => {
  const p = (text: string) => ({ kind: 'p' as const, text });
  const book = [p('An option gives the right. Options expire at expiration.'), p('The strike of the option and its premium.'), p('Sell the straddle before expiration.')];
  const novel = [p('She had no option but to call him. The premium was paid, the room was quiet.'), p('He put the book down.')];
  expect(suggestSets(book, WORD_SETS, 'en-ru', NO_WORDS)).toEqual(['finance-options']);
  expect(suggestSets(novel, WORD_SETS, 'en-ru', NO_WORDS)).toEqual([]);
  expect(suggestSets(book, WORD_SETS, 'ru-en', NO_WORDS)).toEqual([]);
  expect(suggestSets(book, WORD_SETS, 'en-ru', { ...NO_WORDS, sets: ['finance-options'] })).toEqual([]);
  expect(suggestSets(book, WORD_SETS, 'en-ru', { ...NO_WORDS, asked: ['finance-options'] })).toEqual([]);
});

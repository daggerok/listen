/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import type { Block } from '../../doc/model';
import { activeWords, clearBlocks, NO_WORDS, staleBlocks, turnOnSets, withSet } from './book-words';
import { applyFixes } from './fixes';
import { sayWords } from './say-words';
import { speakable } from '../speakable';
import { FINANCE_OPTIONS, WORD_SETS } from './sets/finance-options';

test('activeWords: sets of this direction when on, the own entry wins', () => {
  expect(activeWords(undefined, WORD_SETS, 'en-ru').terms).toEqual([]);
  const on = withSet(NO_WORDS, 'finance-options', true);
  expect(activeWords(on, WORD_SETS, 'en-ru').terms.length).toBe(FINANCE_OPTIONS.terms.length);
  expect(activeWords(on, WORD_SETS, 'ru-en').terms).toEqual([]);
  const mine = { ...on, terms: [{ en: 'call', one: 'кол', many: 'колЫ' }] };
  const calls = activeWords(mine, WORD_SETS, 'en-ru').terms.filter((t) => t.en === 'call');
  expect(calls).toEqual([{ en: 'call', one: 'кол', many: 'колЫ' }]);
  expect(withSet(on, 'finance-options', false).sets).toEqual([]);
});

test('staleBlocks: kept paragraphs whose terms changed; plain ones and the untranslated never', () => {
  const blocks: Block[] = [{ kind: 'p', text: 'Calls are cheap.' }, { kind: 'p', text: 'A plain line.' }, { kind: 'p', text: 'Puts too.' }, { kind: 'equation', text: '1.3' }];
  const terms = FINANCE_OPTIONS.terms;
  const legacy = { v: 2 as const, texts: ['Звонки дешевы.', 'Строка.', null, null], keys: [] };
  expect(staleBlocks(blocks, legacy, terms)).toEqual([0]);
  expect(staleBlocks(blocks, legacy, [])).toEqual([]);
  const fresh = { v: 2 as const, texts: ['⟦call:Np⟧ дешевы.', 'Строка.', null, null], keys: ['call:m', '', null, null] };
  expect(staleBlocks(blocks, fresh, terms)).toEqual([]);
  expect(staleBlocks(blocks, fresh, [])).toEqual([0]);
  expect(clearBlocks(fresh, [0])).toEqual({ v: 2, texts: [null, 'Строка.', null, null], keys: [null, '', null, null] });
});

test('putTerm, dropTerm, putFix, dropFix: the book\'s own entries', async () => {
  const { putTerm, dropTerm, putFix, dropFix } = await import('./book-words');
  const a = putTerm(NO_WORDS, { en: 'call', one: 'колл' });
  const b = putTerm(a, { en: 'calls', one: 'кол', many: 'колЫ' }, 'call');
  expect(b.terms).toEqual([{ en: 'calls', one: 'кол', many: 'колЫ' }]);
  expect(putTerm(b, { en: 'put', one: 'пут' }).terms.length).toBe(2);
  expect(dropTerm(b, 'CALLS').terms).toEqual([]);
  const f = putFix(NO_WORDS, { en: 'option', wrong: 'вариант', right: 'опцион' });
  expect(putFix(f, { wrong: 'x', right: 'y' }, 0).fixes).toEqual([{ wrong: 'x', right: 'y' }]);
  expect(dropFix(f, 0).fixes).toEqual([]);
});

test('putSay, dropSay: the book\'s own "Say as" rules', async () => {
  const { putSay, dropSay } = await import('./book-words');
  const a = putSay(NO_WORDS, { text: 'P/L', say: 'прибыль и убыток' });
  expect(putSay(a, { text: 'P&L', say: 'прибыль и убыток' }, 0).say).toEqual([{ text: 'P&L', say: 'прибыль и убыток' }]);
  expect(putSay(a, { text: 'ETF', say: 'и-ти-эф' }).say.length).toBe(2);
  expect(dropSay(a, 0).say).toEqual([]);
});

test('turnOnSets: the set is on and counted as offered, so turning it off keeps it off', () => {
  const on = turnOnSets(NO_WORDS, ['finance-options']);
  expect(on.sets).toEqual(['finance-options']);
  expect(on.asked).toEqual(['finance-options']);
  expect(turnOnSets(on, ['finance-options'])).toEqual(on);
  expect(withSet(on, 'finance-options', false).asked).toEqual(['finance-options']);
});

test('the owner\'s P/L lines with the finance set on: коллы on the page, profit and loss and a minus in the voice', () => {
  const w = activeWords(turnOnSets(NO_WORDS, ['finance-options']), WORD_SETS, 'en-ru');
  const shown = applyFixes('Короткий вызов P/L: –400 долл. США.', 'Short call P/L: –$400.', w.fixes);
  expect(shown).toBe('Короткий колл P/L: –400 долл. США.');
  expect(applyFixes('Длинный звонок P/L:', 'Long call P/L:', w.fixes)).toBe('Длинный колл P/L:');
  expect(sayWords(speakable(shown, 'ru'), w.terms, w.say, false)).toBe('Короткий колл прибыль и убыток: минус 400 долларов.');
});

/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import type { Block } from '../../doc/model';
import { activeWords, clearBlocks, NO_WORDS, staleBlocks, withSet } from './book-words';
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

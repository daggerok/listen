/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { sayForms, saySample, sayWords, withAccent } from './say-words';

const A = '́';
const call = { en: 'call', one: 'колл', many: 'коллЫ' };

test('withAccent: after the stressed vowel, the next vowel when the form moved, nothing without a mark', () => {
  expect(withAccent('коллы', 4)).toBe(`коллы${A}`);
  expect(withAccent('коллов', 4)).toBe(`колло${A}в`);
  expect(withAccent('колл', 4)).toBe(`ко${A}лл`);
  expect(withAccent('колл', -1)).toBe('колл');
});

test('sayForms: the "Say as" spelling in every form, the stress on the plural only when marked there', () => {
  expect(sayForms({ en: 'call', one: 'колл', sayOne: 'кол', sayMany: 'колЫ' }, false).slice(6, 8)).toEqual(['колы', 'колов']);
  expect(sayForms(call, true)[0]).toBe('колл');
  expect(sayForms(call, true)[7]).toBe(`колло${A}в`);
});

test('sayWords: forms become spoken forms, capital kept; stress only with the marks on; rules as exact text', () => {
  const own = [{ en: 'call', one: 'колл', sayOne: 'кол', sayMany: 'колЫ' }];
  expect(sayWords('Коллы и два колла, без коллов.', own, [], false)).toBe('Колы и два кола, без колов.');
  expect(sayWords('Коллы и путы.', [call], [], false)).toBe('Коллы и путы.');
  expect(sayWords('Коллы и путы.', [call], [], true)).toBe(`Коллы${A} и путы.`);
  expect(sayWords('Колл не меняется.', [call], [], true)).toBe('Колл не меняется.');
  expect(sayWords('P/L равен 5, а P/L/S нет.', [], [{ text: 'P/L', say: 'прибыль и убыток' }], false)).toBe('прибыль и убыток равен 5, а прибыль и убыток/S нет.');
  expect(sayWords('Звонок другу.', [call], [], true)).toBe('Звонок другу.');
});

test('saySample: what ▶ says for a term', () => {
  expect(saySample({ en: 'call', one: 'колл', sayOne: 'кол', sayMany: 'колЫ' }, false)).toBe('кол, колы, колов');
  expect(saySample({ en: 'premium', one: 'премия' }, false)).toBe('премия, премии, премий');
});

test('Reading.spoken: the say option runs after the symbols became words, equations stay as they are', async () => {
  const { Reading } = await import('../reading');
  const doc = { title: 'T', lang: 'ru' as const, chapters: [], blocks: [{ kind: 'p' as const, text: 'Коллы выросли на 5 %.' }, { kind: 'equation' as const, text: '1.2' }] };
  const r = new Reading(doc, { equations: 'say', say: (s, lang) => (lang === 'ru' ? sayWords(s, [{ en: 'call', one: 'колл', sayOne: 'кол' }], [], false) : s) });
  expect(r.spoken({ block: 0, sent: 0 })).toBe('Колы выросли на 5 процентов.');
  expect(r.spoken({ block: 1, sent: 0 })).toBe('Формула 1.2.');
});

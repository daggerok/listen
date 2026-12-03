/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { nounClass, nounForms, slotOf, stressOf } from './ru-noun';

test('nounForms: masculine nouns ending in a consonant', () => {
  expect(nounForms('колл')).toEqual(['колл', 'колла', 'коллу', 'колл', 'коллом', 'колле', 'коллы', 'коллов', 'коллам', 'коллы', 'коллами', 'коллах']);
  expect(nounForms('страйк')?.slice(6, 8)).toEqual(['страйки', 'страйков']);
  expect(nounForms('хедж')?.slice(4, 8)).toEqual(['хеджем', 'хедже', 'хеджи', 'хеджей']);
  expect(nounForms('трактор')?.[7]).toBe('тракторов');
});

test('nounForms: feminine nouns in -а, -я, -ия', () => {
  expect(nounForms('акция')).toEqual(['акция', 'акции', 'акции', 'акцию', 'акцией', 'акции', 'акции', 'акций', 'акциям', 'акции', 'акциями', 'акциях']);
  expect(nounForms('лампа')).toEqual(['лампа', 'лампы', 'лампе', 'лампу', 'лампой', 'лампе', 'лампы', 'ламп', 'лампам', 'лампы', 'лампами', 'лампах']);
  expect(nounForms('премия')?.[7]).toBe('премий');
});

test('nounForms: a phrase inflects its first word; fixed words give null', () => {
  expect(nounForms('цена исполнения')?.slice(0, 2)).toEqual(['цена исполнения', 'цены исполнения']);
  expect(nounForms('длинный колл')).toBeNull();
  expect(nounForms('портфель')).toBeNull();
  expect(nounForms('кОлл')?.[1]).toBe('колла'); // a stress mark does not change the forms
});

test('nounForms: the plural the listener typed is used', () => {
  expect(nounForms('кол', 'колЫ')?.slice(6, 8)).toEqual(['колы', 'колов']);
});

test('nounClass and slotOf', () => {
  expect([nounClass('колл'), nounClass('акция'), nounClass('цена исполнения'), nounClass('длинный колл'), nounClass('портфель')]).toEqual(['m', 'f', 'f', 'fixed', 'fixed']);
  const forms = nounForms('трактор') ?? [];
  expect(slotOf(forms, 'Тракторами')).toBe(10);
  expect(slotOf(forms, 'трактора')).toBe(1);
  expect(slotOf(forms, 'тракторный')).toBe(-1);
});

test('stressOf: a capital vowel or an accent mark', () => {
  expect(stressOf('коллЫ')).toEqual({ plain: 'коллы', at: 4 });
  expect(stressOf('колл')).toEqual({ plain: 'колл', at: -1 });
  expect(stressOf('ко́ллы')).toEqual({ plain: 'коллы', at: 1 });
  expect(stressOf('Опцион')).toEqual({ plain: 'опцион', at: -1 });
});

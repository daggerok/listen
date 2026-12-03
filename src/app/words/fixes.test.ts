/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { applyFixes, hasEnglish, wrongVariants } from './fixes';
import { FINANCE_OPTIONS } from './sets/finance-options';

const fixes = FINANCE_OPTIONS.fixes;

test('applyFixes: the right word in the same form, only where the English has the term', () => {
  expect(applyFixes('Варианты - это контракты, без вариантов.', 'Options are contracts.', fixes)).toBe('Опционы - это контракты, без опционов.');
  expect(applyFixes('Варианты разные.', 'There are many ways.', fixes)).toBe('Варианты разные.');
  expect(applyFixes('Он продал два звонка, звонкам конец.', 'He sold two calls.', fixes)).toBe('Он продал два колла, коллам конец.');
  expect(applyFixes('Стоимость забастовки, за одну партию, за одну долю.', 'The strike price is $105 per one lot ($1 per share).', fixes))
    .toBe('Стоимость страйка, за одну лот, за одну акцию.');
});

test('applyFixes: a fixed right side, an exact phrase, never inside a longer word', () => {
  expect(applyFixes('Хулиган на рынке.', 'A bullish market.', fixes)).toBe('Настроен на рост на рынке.');
  expect(applyFixes('время получения дохода', 'before earnings', fixes)).toBe('время отчета о прибыли');
  expect(applyFixes('Вариантность высока.', 'Options vary.', fixes)).toBe('Вариантность высока.');
});

test('hasEnglish: plural and possessive count, other words do not', () => {
  expect(hasEnglish('Two calls', 'call')).toBe(true);
  expect(hasEnglish("the call's premium", 'call')).toBe(true);
  expect(hasEnglish('recall', 'call')).toBe(false);
  expect(hasEnglish('The strike price', 'strike')).toBe(true);
});

test('applyFixes: an own fix of a word with a fleeting vowel finds every form', () => {
  const own = [{ wrong: 'звонок', right: 'колл', en: 'call' }];
  expect(applyFixes('Есть два варианта: звонки и путы. Без звонков, к звонкам.', 'There are two options: calls and puts.', own))
    .toBe('Есть два варианта: коллы и путы. Без коллов, к коллам.');
  expect(wrongVariants({ wrong: 'отец', right: 'папа' })[1]?.slice(0, 3)).toEqual(['отец', 'отца', 'отцу']);
  expect(wrongVariants({ wrong: 'вариант', right: 'опцион' })).toHaveLength(1);
});

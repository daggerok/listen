/// <reference lib="esnext" />
// Ready set "Finance: options" (design section 5, owner 2026-12-03: options are опционы, calls are not звонки). The
// owner's choices taken with the recommended options: колл and коллы (Q1), страйк (Q3), "настроен на рост" (Q8).
// The noun is the term and the model adds the adjective itself: "long call" becomes "длинный колл"
import type { WordSet } from '../model';

const TRADER = ['трейдер', 'трейдера', 'трейдеру', 'трейдера', 'трейдером', 'трейдере', 'трейдеры', 'трейдеров', 'трейдерам', 'трейдеров', 'трейдерами', 'трейдерах'];
const CALL_WRONG = ['звонок', 'звонка', 'звонку', 'звонок', 'звонком', 'звонке', 'звонки', 'звонков', 'звонкам', 'звонки', 'звонками', 'звонках'];

export const FINANCE_OPTIONS: WordSet = {
  id: 'finance-options',
  name: 'Finance: options',
  pair: 'en-ru',
  signs: ['option', 'strike', 'expiration', 'straddle', 'strangle', 'premium', 'spread'],
  terms: [
    { en: 'option', one: 'опцион' },
    { en: 'call', one: 'колл', verbToo: true },
    { en: 'put', one: 'пут', verbToo: true },
    { en: 'strike price', one: 'страйк' },
    { en: 'strike', one: 'страйк', verbToo: true },
    { en: 'share', one: 'акция', verbToo: true },
    { en: 'stock', one: 'акция' },
    { en: 'lot', one: 'лот' },
    { en: 'spread', one: 'спред', verbToo: true },
    { en: 'strangle', one: 'стрэнгл' },
    { en: 'straddle', one: 'стрэддл' },
    { en: 'hedge', one: 'хедж', verbToo: true },
    { en: 'premium', one: 'премия' },
    { en: 'contract', one: 'контракт' },
    { en: 'expiration', one: 'экспирация' },
    { en: 'trader', one: 'трейдер', forms: TRADER },
  ],
  fixes: [
    { en: 'option', wrong: 'вариант', right: 'опцион' },
    { en: 'call', wrong: 'звонок', right: 'колл', wrongForms: CALL_WRONG },
    { en: 'call', wrong: 'вызов', right: 'колл' },
    { en: 'call', wrong: 'призыв', right: 'колл' },
    { en: 'strike', wrong: 'забастовка', right: 'страйк' },
    { en: 'lot', wrong: 'партия', right: 'лот' },
    { en: 'share', wrong: 'доля', right: 'акция' },
    { en: 'stock', wrong: 'запасы', right: 'акции' },
    { en: 'trader', wrong: 'торговец', right: 'трейдер' },
    { en: 'bullish', wrong: 'хулиган', right: 'настроен на рост' },
    { en: 'earnings', wrong: 'получения дохода', right: 'отчета о прибыли' },
  ],
  say: [{ text: 'P/L', say: 'прибыль и убыток' }],
};

export const WORD_SETS: WordSet[] = [FINANCE_OPTIONS];

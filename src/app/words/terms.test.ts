/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import type { Term } from './model';
import { FINANCE_OPTIONS } from './sets/finance-options';
import { freeStandIns, STAND_INS } from './stand-ins';
import { findTerms, protect, protectKey, render, restore, termForm, withTerms } from './terms';
import type { TranslatePort } from '../translation';

const terms = FINANCE_OPTIONS.terms;
const en = (s: string) => findTerms(s, terms).map((h) => `${h.term.en}${h.plural ? '+s' : ''}${h.capital ? '^' : ''}`);

test('findTerms: longest first, plurals, possessive, capitals; not inside other words', () => {
  expect(en('The strike price is $105 and the long call costs $100 per one lot.')).toEqual(['strike price', 'call', 'lot']);
  expect(en('Calls and puts; the call\'s premium.')).toEqual(['call+s^', 'put+s', 'call', 'premium']);
  expect(en('A so-called recall of options.')).toEqual(['option+s']);
});

test('findTerms: "a lot of" is not the contract lot', () => {
  expect(en('He lost a lot of money on calls.')).toEqual(['call+s']);
  expect(en('A lot changed, a whole lot.')).toEqual([]);
  expect(en('A lot size of 100, one lot, two lots.')).toEqual(['lot', 'lot', 'lot+s']);
});

test('findTerms: "lots of" is not the contract lot, counted lots are', () => {
  expect(en('He made lots of money on calls.')).toEqual(['call+s']);
  expect(en('Lots of traders, lots and lots of hope.')).toEqual(['trader+s']);
  expect(en('Two lots of 100 shares, 3 lots of stock.')).toEqual(['lot+s', 'share+s', 'lot+s', 'stock']);
  expect(en('He sold both lots of the stock, then these lots of hers.')).toEqual(['lot+s', 'stock', 'lot+s']);
  expect(en('It trades in lots of 100.')).toEqual(['lot+s']);
});

test('findTerms: a term that is also a verb is skipped where it is a verb', () => {
  expect(en('He calls his broker and puts on a trade.')).toEqual([]);
  expect(en('The trader sold two calls.')).toEqual(['trader', 'call+s']);
  expect(en('We put on a short put.')).toEqual(['put']);
});

test('protect: terms become stand-ins of their gender, the same term the same stand-in, articles follow', () => {
  const p = protect('An option is cheap; options and calls and shares.', terms, STAND_INS);
  expect(p.text).toBe('A tractor is cheap; tractors and microscopes and pyramids.');
  expect(p.slots.map((s) => `${s.term.en}=${s.standIn.en}`)).toEqual(['option=tractor', 'call=microscope', 'share=pyramid']);
  expect(protect('No terms here.', terms, STAND_INS)).toEqual({ text: 'No terms here.', slots: [] });
});

test('protect: more terms than stand-ins leave the rest as they are', () => {
  const p = protect('options, calls and puts', terms, STAND_INS.slice(0, 1));
  expect(p.text).toBe('tractors, calls and puts');
});

test('restore and render: the stand-in comes back as a marker in its form, then as the listener\'s word', () => {
  const p = protect('The trader sold two calls and bought five puts.', terms, STAND_INS);
  const r = restore('Трактор продал два микроскопа и купил пять магнитов.', p.slots);
  expect(r).toEqual({ text: '⟦trader:Ns⟧ продал два ⟦call:gs⟧ и купил пять ⟦put:gp⟧.', ok: true });
  expect(render(r.text, terms)).toBe('Трейдер продал два колла и купил пять путов.');
  const mine: Term[] = terms.map((t) => (t.en === 'call' ? { ...t, one: 'кол', many: 'колЫ' } : t));
  expect(render(r.text, mine)).toBe('Трейдер продал два кола и купил пять путов.');
  expect(render('нет ⟦gamma:gs⟧', terms)).toBe('нет gamma');
});

test('restore: a lost, changed or untranslated stand-in is not ok', () => {
  const p = protect('The call is cheap.', terms, STAND_INS);
  expect(restore('Звонок дешевый.', p.slots).ok).toBe(false);
  expect(restore('Тракторный завод.', p.slots).ok).toBe(false);
  expect(restore('The tractor дешевый.', p.slots).ok).toBe(false);
});

test('termForm: own forms for animate nouns, the plural as typed for a fixed word', () => {
  const trader = terms.find((t) => t.en === 'trader') as Term;
  expect(termForm(trader, 3)).toBe('трейдера');
  expect(termForm({ en: 'x', one: 'длинный колл', many: 'длинные коллы' }, 7)).toBe('длинные коллы');
});

test('protectKey: the protected terms of a block with their gender', () => {
  expect(protectKey('Calls and shares, and calls again.', terms)).toBe('call:m,share:f');
  expect(protectKey('Nothing here.', terms)).toBe('');
});

test('freeStandIns: a stand-in the book uses is left out', () => {
  expect(freeStandIns('He drove a tractor to the lamp shop.').map((s) => s.en)).not.toContain('tractor');
  expect(freeStandIns('He drove a tractor to the guitar shop.').map((s) => s.en)).not.toContain('guitar');
});

test('withTerms: protects, restores, and translates a sentence that lost its stand-in again plainly', async () => {
  const seen: string[][] = [];
  const port: TranslatePort = {
    async translate(_pair, texts) {
      seen.push(texts);
      // every sentence gets its own stand-ins; the second one comes back without its stand-in
      return texts.map((t) => (t === 'A tractor.' ? 'Что-то другое.' : t.indexOf('tractor') >= 0 ? 'Два трактора.' : 'Простой перевод.'));
    },
  };
  const out = await withTerms(port, () => terms, STAND_INS).translate('en-ru', ['Two options.', 'A call.']);
  expect(out).toEqual(['Два ⟦option:gs⟧.', 'Простой перевод.']);
  expect(seen).toEqual([['Two tractors.', 'A tractor.'], ['A call.']]);
  expect(await withTerms(port, () => terms, STAND_INS).translate('ru-en', ['x'])).toEqual(['Простой перевод.']);
});

test('previewForms: the forms under a term', async () => {
  const { previewForms } = await import('./terms');
  expect(previewForms({ en: 'call', one: 'колл' })).toBe('нет коллов, к коллам, с коллами');
  expect(previewForms({ en: 'share', one: 'акция' })).toBe('нет акций, к акциям, с акциями');
});

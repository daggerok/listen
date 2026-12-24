/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { pluralRu } from './ru-plural';
import { sayLetters, sayMoney } from './say';
import { speakable } from '../speakable';
import { splitSentences } from '../sentences';

test('pluralRu: the form after a number', () => {
  const f = (n: string) => pluralRu(n, 'one', 'few', 'many');
  expect(['1', '21', '101'].map(f)).toEqual(['one', 'one', 'one']);
  expect(['2', '3', '4', '22'].map(f)).toEqual(['few', 'few', 'few', 'few']);
  expect(['0', '5', '11', '12', '14', '25', '105', '111'].map(f)).toEqual(Array(8).fill('many'));
  expect(['2,50', '0.5'].map(f)).toEqual(['few', 'few']);
  expect(f('1 250')).toBe('many');
  expect(f('1 001')).toBe('one');
});

test('sayMoney: dollars, roubles, scales and percents in words, no abbreviation dot left', () => {
  expect(sayMoney('Цена 100 долл. США за акцию')).toBe('Цена 100 долларов за акцию');
  expect(sayMoney('стоит 1 долл. США, а')).toBe('стоит 1 доллар, а');
  expect(sayMoney('всего 2,50 долл.')).toBe('всего 2,50 доллара.');
  expect(sayMoney('Он заплатил 5 долл.')).toBe('Он заплатил 5 долларов.');
  expect(sayMoney('Он заплатил 5 долл. Потом ушел.')).toBe('Он заплатил 5 долларов Потом ушел.');
  expect(sayMoney('рынок в 3 млн. долл. США')).toBe('рынок в 3 миллиона долларов');
  expect(sayMoney('около 1 250 руб. в день')).toBe('около 1 250 рублей в день');
  expect(sayMoney('выручка 21 млрд, а')).toBe('выручка 21 миллиард, а');
  expect(sayMoney('стоит $105 за лот')).toBe('стоит 105 долларов за лот');
  expect(sayMoney('рост на 1 % и на 5%')).toBe('рост на 1 процент и на 5 процентов');
  expect(sayMoney('цены в долл. США')).toBe('цены в долларах США'.replace('долларах', 'долларов'));
  expect(sayMoney('без денег')).toBe('без денег');
});

test('sayMoney: thousands commas of the English text are not a decimal point', () => {
  expect(sayMoney('Цена $1,250,000 за дом')).toBe('Цена 1250000 долларов за дом');
  expect(sayMoney('Счёт $25,000.')).toBe('Счёт 25000 долларов.');
  expect(sayMoney('Счёт $25,000, а долг 1,000 долл. США')).toBe('Счёт 25000 долларов, а долг 1000 долларов');
  expect(sayMoney('выручка $1,250,000.50')).toBe('выручка 1250000.50 доллара');
  expect(sayMoney('рост 1,125% и $1,125 млрд, 0,125 руб.')).toBe('рост 1,125 процента и 1,125 миллиарда долларов, 0,125 рубля.');
});

test('speakable: a spaced dash in running text is a pause, not a minus', () => {
  expect(speakable('The war killed many – 20 million people died.', 'en')).toBe('The war killed many, 20 million people died.');
  expect(speakable('Население города – 20 тысяч человек.', 'ru')).toBe('Население города, 20 тысяч человек.');
  expect(speakable('– 5 минут, и всё', 'ru')).toBe(', 5 минут, и всё');
  expect(speakable('a loss of –$400 and P/L: - 400', 'en')).toBe('a loss of minus $400 and P/L: minus 400');
});

test('sayLetters: a single letter in brackets by its Russian name, Cyrillic look-alikes too', () => {
  expect(sayLetters('105 долларов (K), а')).toBe('105 долларов, ка,, а');
  expect(sayLetters('цена (S) и (К)')).toBe('цена, эс, и, ка,');
  expect(sayLetters('фонд ETF (SPY)')).toBe('фонд ETF (SPY)');
});

test('speakable: the owner\'s sentence is spoken without a dot or brackets in the middle', () => {
  expect(speakable('Страйк составляет 105 долл. США (K), а длинный колл стоит 100 долл. США за один лот (1 долл. США за акцию).', 'ru'))
    .toBe('Страйк составляет 105 долларов, ка, а длинный колл стоит 100 долларов за один лот (1 доллар за акцию).');
  expect(speakable('Рост на 1%.', 'ru')).toBe('Рост на 1 процент.');
  expect(speakable('The price is $105 (K).', 'en')).toBe('The price is $105 (K).');
});

test('splitSentences: "долл. США" stays in one sentence, a real end after "долл." still splits', () => {
  expect(splitSentences('Цена 100 долл. США за акцию. Потом выросла.', 'ru')).toEqual(['Цена 100 долл. США за акцию.', 'Потом выросла.']);
  expect(splitSentences('Он заплатил 5 долл. Потом ушел.', 'ru')).toEqual(['Он заплатил 5 долл.', 'Потом ушел.']);
  expect(splitSentences('Купил 3 шт. Товара было мало.', 'ru').length).toBe(1);
});

test('speakable: a dash before an amount is a minus, a range and a pause are not', () => {
  expect(speakable('Короткий колл P/L: –400 долл. США.', 'ru')).toBe('Короткий колл P/L: минус 400 долларов.');
  expect(speakable('Short call P/L: –$400.', 'en')).toBe('Short call P/L: minus $400.');
  expect(speakable('Итог (-5) и = -3', 'ru')).toBe('Итог (минус 5) и = минус 3');
  expect(speakable('Страницы 10–20 и 30 - 40', 'ru')).toBe('Страницы 10 до 20 и 30 - 40');
  expect(speakable('Ответ – это 5', 'ru')).toBe('Ответ, это 5');
});

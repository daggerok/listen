/// <reference lib="esnext" />
// How a Russian sentence is spoken, not shown (design: .claude/docs/repos/listen/terms-and-pronunciation.md 4.1-4.3;
// owner 2026-12-03: "100 долл. США" was spoken with a big pause at the dot). Money, scales and percents become words
// in the form the number needs, so no abbreviation dot reaches the voice; a single Latin letter in brackets is said
// by its Russian name. Runs when a sentence is spoken, so translations already kept are spoken right too
import { pluralRu } from './ru-plural';

// a number: groups of three after a space ("1 250") or plain digits, then maybe a decimal part
const NUM = '(\\d{1,3}(?:[ \\u00a0]\\d{3})+|\\d+)((?:[.,]\\d+)?)';
const SCALES: Record<string, [string, string, string]> = {
  тыс: ['тысяча', 'тысячи', 'тысяч'], млн: ['миллион', 'миллиона', 'миллионов'], млрд: ['миллиард', 'миллиарда', 'миллиардов'],
};
const CURRENCY: Record<string, [string, string, string]> = { долл: ['доллар', 'доллара', 'долларов'], руб: ['рубль', 'рубля', 'рублей'] };
const NOT_LETTER = '(?![\\p{L}])';
const MONEY = new RegExp(`${NUM}(?:\\s?(тыс|млн|млрд)\\.?)?\\s?(долл|руб)\\.?(?:\\s?США)?${NOT_LETTER}`, 'gu');
const DOLLAR_SIGN = new RegExp(`\\$\\s?${NUM}(?:\\s?(тыс|млн|млрд)\\.?)?`, 'g');
const SCALE_ONLY = new RegExp(`${NUM}\\s?(тыс|млн|млрд)\\.?${NOT_LETTER}`, 'gu');
const PERCENT = new RegExp(`${NUM}\\s?%`, 'g');
const BARE_DOLL = new RegExp('(?<![\\p{L}])долл\\.?\\s?США', 'gu');

// thousands commas kept from the English text ("$1,250,000") go: two groups or more are always thousands; one group
// only as money without a scale, because "1,125 млрд" and "1,125%" are Russian decimals
const THOUSANDS = /[1-9]\d{0,2}(?:,\d{3}){2,}(?!\d)/g;
const DOLLAR_THOUSAND = /(\$\s?[1-9]\d{0,2}),(\d{3})(?!\d|,\d)(?!\s?(?:тыс|млн|млрд))/g;
const WORD_THOUSAND = new RegExp('(?<![\\d,.])([1-9]\\d{0,2}),(\\d{3})(?=\\s?(?:долл|руб)(?![\\p{L}]))', 'gu');
const plainThousands = (text: string): string =>
  text.replace(THOUSANDS, (n) => n.replace(/,/g, '')).replace(DOLLAR_THOUSAND, '$1$2').replace(WORD_THOUSAND, '$1$2');

const forms = (n: string, f: [string, string, string]) => pluralRu(n, f[0], f[1], f[2]);
const scaled = (n: string, scale: string | undefined): string => (scale ? ` ${forms(n, SCALES[scale] as [string, string, string])}` : '');

/** "100 долл. США" -> "100 долларов", "3 млн. долл." -> "3 миллиона долларов", "$105" -> "105 долларов", "1 %" ->
 * "1 процент"; a dot that ended the sentence stays */
export function sayMoney(text: string): string {
  const end = (all: string, at: number, src: string) => (all.slice(-1) === '.' && /^\s*$/.test(src.slice(at + all.length)) ? '.' : '');
  let s = plainThousands(text).replace(MONEY,(all: string, int: string, frac: string, scale: string | undefined, cur: string, at: number, src: string) => {
    const n = int + frac;
    const money = CURRENCY[cur] as [string, string, string];
    return `${n}${scaled(n, scale)} ${scale ? money[2] : forms(n, money)}${end(all, at, src)}`;
  });
  s = s.replace(DOLLAR_SIGN, (_all: string, int: string, frac: string, scale: string | undefined) => {
    const n = int + frac;
    return `${n}${scaled(n, scale)} ${scale ? 'долларов' : pluralRu(n, 'доллар', 'доллара', 'долларов')}`;
  });
  s = s.replace(SCALE_ONLY, (all: string, int: string, frac: string, scale: string, at: number, src: string) => `${int + frac}${scaled(int + frac, scale)}${end(all, at, src)}`);
  s = s.replace(PERCENT, (_all: string, int: string, frac: string) => `${int + frac} ${pluralRu(int + frac, 'процент', 'процента', 'процентов')}`);
  return s.replace(BARE_DOLL, 'долларов США');
}

const LETTERS: Record<string, string> = {
  A: 'а', B: 'бэ', C: 'цэ', D: 'дэ', E: 'е', F: 'эф', G: 'гэ', H: 'аш', I: 'и', J: 'йот', K: 'ка', L: 'эль', M: 'эм', N: 'эн', O: 'о',
  P: 'пэ', Q: 'ку', R: 'эр', S: 'эс', T: 'тэ', U: 'у', V: 'вэ', W: 'дабл-ю', X: 'икс', Y: 'игрек', Z: 'зэт',
};
// Opus-MT sometimes writes the letter of "(K)" in Cyrillic: the look-alikes are read as the Latin letter
const LOOK_ALIKE: Record<string, string> = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', О: 'O', Р: 'P', Т: 'T', Х: 'X' };

/** "(K)" -> ", ка,", "(S)" -> ", эс,", also a Cyrillic look-alike "(К)"; words like "ETF" stay */
export function sayLetters(text: string): string {
  return text.replace(/\s?\(([A-Z]|[АВСЕНКМОРТХ])\)/g, (all: string, c: string) => {
    const name = LETTERS[LOOK_ALIKE[c] ?? c];
    return name ? `, ${name},` : all;
  });
}

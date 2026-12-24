/// <reference lib="esnext" />
// What is spoken, not what is shown (plan section 3): symbols the voices stumble on become words
import type { Lang } from '../doc/model';
import { sayLetters, sayMoney } from './words/say';

const NAMES: Record<string, [string, string]> = {
  'α': ['alpha', 'альфа'], 'β': ['beta', 'бета'], 'γ': ['gamma', 'гамма'], 'Γ': ['gamma', 'гамма'], 'δ': ['delta', 'дельта'], 'Δ': ['delta', 'дельта'],
  'ε': ['epsilon', 'эпсилон'], 'θ': ['theta', 'тета'], 'λ': ['lambda', 'лямбда'], 'μ': ['mu', 'мю'], 'π': ['pi', 'пи'], 'ρ': ['rho', 'ро'],
  'σ': ['sigma', 'сигма'], 'Σ': ['sigma', 'сигма'], 'τ': ['tau', 'тау'], 'φ': ['phi', 'фи'], 'χ': ['chi', 'хи'], 'ω': ['omega', 'омега'],
  '∞': ['infinity', 'бесконечность'], '±': ['plus or minus', 'плюс минус'], '≈': ['approximately', 'приблизительно'], '≤': ['less than or equal to', 'меньше или равно'],
  '≥': ['greater than or equal to', 'больше или равно'], '≠': ['not equal to', 'не равно'], '×': ['times', 'умножить на'], '√': ['square root of', 'корень из'],
  '∑': ['sum of', 'сумма'], '∫': ['integral of', 'интеграл'], '→': ['to', 'в'], '%': ['percent', 'процентов'],
};

// \b does not see Cyrillic letters, so a word start is "no letter before" (lookbehind with the u flag)
const word = (src: string) => new RegExp('(?<!\\p{L})' + src, 'gu');
const RU_ABBR: [RegExp, string][] = [
  [word('т\\.\\s?е\\.'), 'то есть'], [word('т\\.\\s?д\\.'), 'так далее'], [word('т\\.\\s?п\\.'), 'тому подобное'],
  [word('и\\s?др\\.'), 'и другие'], [/№\s?/g, 'номер '],
];

export function speakable(text: string, lang: Lang): string {
  const ru = lang === 'ru';
  let s = text.replace(/[‐‑]/g, '-').replace(/́/g, '');
  s = s.replace(/−(?=\s?[\d$])/g, ru ? 'минус ' : 'minus ');
  s = s.replace(/(\d)\s?[–—]\s?(\d)/g, ru ? '$1 до $2' : '$1 to $2');
  // a dash or hyphen standing for a minus before an amount: "P/L: –$400", "(-5)" (owner 2026-12-03: "–400" was said
  // without its minus). Elsewhere only a dash touching the number is a minus: "died – 20 million" is a pause
  const minus = ru ? 'минус ' : 'minus ';
  s = s.replace(/([(:=]\s?)[–—-]\s?(?=\$?\d)/g, `$1${minus}`).replace(/^[–—-](?=\$?\d)/, minus).replace(/(\s)–(?=\$?\d)/g, `$1${minus}`);
  s = s.replace(/[–—]/g, ', ');
  if (ru) s = sayLetters(sayMoney(s));
  s = s.replace(/[αβγΓδΔεθλμπρσΣτφχω∞±≈≤≥≠×√∑∫→%]/g, (c) => {
    const n = NAMES[c];
    return n ? ' ' + (ru ? n[1] : n[0]) + ' ' : c;
  });
  if (ru) RU_ABBR.forEach(([re, w]) => { s = s.replace(re, w); });
  return s.replace(/\s+([,.;:!?])/g, '$1').replace(/,([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
}

/** The spoken line of an equation label "1.9" (owner Q7: say the number); a formula without a number is "Formula." */
export function equationLine(label: string, lang: Lang): string {
  if (!label) return lang === 'ru' ? 'Формула.' : 'Formula.';
  return (lang === 'ru' ? 'Формула ' : 'Equation ') + label + '.';
}

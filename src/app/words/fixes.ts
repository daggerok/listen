/// <reference lib="esnext" />
// The fix list (design section 2.1, layer 2): a wrong Russian word of a kept translation becomes the right one in the
// same case and number ("вариантов" -> "опционов"), only in a paragraph whose English original has the fix's English
// term, so "забастовка" about a real strike of workers stays. Applied when the text is shown, so a fix shows at once
import type { Fix } from './model';
import { nounForms } from './ru-noun';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const capital = (w: string) => w.charAt(0) !== w.charAt(0).toLowerCase();
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** True when the English text has the word (its plural and possessive too) */
export function hasEnglish(source: string, en: string): boolean {
  return new RegExp(`(?<![A-Za-z])${escape(en.trim()).replace(/\s+/g, '\\s+')}(s|es)?(?![A-Za-z])`, 'i').test(source);
}

// a word whose last vowel falls out in the other forms (звонок -> звонка, отец -> отца, огонёк -> огонька): the
// wrong side is matched both ways, a form that does not exist simply never occurs in a translation
const FLEETING = new RegExp('[^аеёиоуыэюя][оеё][кцнлр]$', 'u');
function fleeting(one: string, forms: string[]): string[] | null {
  if (!FLEETING.test(one)) return null;
  const at = one.length - 2;
  return forms.map((f) => (f === one ? f : f.slice(0, at) + f.slice(at + 1)));
}

/** Every way the wrong word of a fix can look: its own 12 forms, or the ones made from it, and with a fleeting vowel */
export function wrongVariants(f: Fix): string[][] {
  if (f.wrongForms && f.wrongForms.length === 12) return [f.wrongForms];
  const one = f.wrong.trim().toLowerCase();
  const forms = nounForms(one);
  if (!forms) return [];
  const other = fleeting(one, forms);
  return other ? [forms, other] : [forms];
}

export function applyFixes(text: string, source: string, fixes: Fix[]): string {
  let s = text;
  fixes.forEach((f) => {
    if (!f.wrong.trim() || (f.en && !hasEnglish(source, f.en))) return;
    const variants = wrongVariants(f);
    const right = nounForms(f.right);
    if (!variants.length) {
      s = s.replace(new RegExp(`(?<![\\p{L}])${escape(f.wrong.trim())}(?![\\p{L}])`, 'giu'), (w) => (capital(w) ? cap(f.right) : f.right));
      return;
    }
    // the longest forms first, so "вариантами" is not taken for "вариант" + "ами"
    const all: string[] = [];
    variants.forEach((v) => v.forEach((w) => { if (all.indexOf(w) < 0) all.push(w); }));
    all.sort((a, b) => b.length - a.length);
    const re = new RegExp(`(?<![\\p{L}])(${all.map(escape).join('|')})(?![\\p{L}])`, 'giu');
    s = s.replace(re, (w) => {
      const low = w.toLowerCase();
      const slot = variants.map((v) => v.indexOf(low)).filter((i) => i >= 0)[0] ?? 0;
      const out = right ? right[slot] ?? f.right : f.right;
      return capital(w) ? cap(out) : out;
    });
  });
  return s;
}

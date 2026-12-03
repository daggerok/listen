/// <reference lib="esnext" />
// Russian noun forms from the word as typed (design section 2.4): a masculine noun ending in a consonant and a feminine
// one in -а, -я or -ия get their 12 forms by rule; anything else (neuter, a soft sign, an adjective first) is "fixed",
// used as typed in every case. A phrase inflects its first word and keeps the rest ("цена исполнения")
import { SLOTS } from './model';

export type NounClass = 'm' | 'f' | 'fixed';

const CONSONANT = /[бвгджзклмнпрстфхцчшщ]$/;
const HUSHING = /[жчшщ]$/;
const VELAR_OR_HUSHING = /[гкхжчшщ]$/;
const ADJECTIVE = /(ый|ий|ой|ая|яя|ое|ее)$/;

const lower = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** "коллЫ" -> the plain word and the index of the stressed vowel (a capital vowel or one followed by U+0301), -1 if none */
export function stressOf(word: string): { plain: string; at: number } {
  const acute = word.indexOf('́');
  if (acute > 0) return { plain: word.replace(/́/g, '').toLowerCase(), at: acute - 1 };
  const m = /[АЕЁИОУЫЭЮЯ]/.exec(word.slice(1));
  const plain = word.toLowerCase();
  return { plain, at: m && word.slice(1) !== word.slice(1).toUpperCase() ? m.index + 1 : -1 };
}

function headClass(head: string): NounClass {
  if (ADJECTIVE.test(head) && head.length > 3) return 'fixed';
  if (CONSONANT.test(head)) return 'm';
  if (/[ая]$/.test(head)) return 'f';
  return 'fixed';
}

export function nounClass(one: string): NounClass {
  const [head = ''] = lower(stressOf(one).plain).split(' ');
  return headClass(head);
}

function masculine(w: string, many?: string): string[] {
  const np = many ?? w + (VELAR_OR_HUSHING.test(w) ? 'и' : 'ы');
  const gp = w + (HUSHING.test(w) ? 'ей' : /ц$/.test(w) ? 'ев' : 'ов');
  const is = w + (/[жчшщц]$/.test(w) ? 'ем' : 'ом');
  return [w, w + 'а', w + 'у', w, is, w + 'е', np, gp, w + 'ам', np, w + 'ами', w + 'ах'];
}

function feminine(w: string, many?: string): string[] {
  const stem = w.slice(0, -1);
  if (/ия$/.test(w)) {
    const s = w.slice(0, -2);
    return [w, s + 'ии', s + 'ии', s + 'ию', s + 'ией', s + 'ии', many ?? s + 'ии', s + 'ий', s + 'иям', many ?? s + 'ии', s + 'иями', s + 'иях'];
  }
  if (/я$/.test(w)) {
    const np = many ?? stem + 'и';
    return [w, stem + 'и', stem + 'е', stem + 'ю', stem + 'ей', stem + 'е', np, stem + 'ь', stem + 'ям', np, stem + 'ями', stem + 'ях'];
  }
  const gs = stem + (VELAR_OR_HUSHING.test(stem) ? 'и' : 'ы');
  const np = many ?? gs;
  return [w, gs, stem + 'е', stem + 'у', stem + (/[жчшщц]$/.test(stem) ? 'ей' : 'ой'), stem + 'е', np, stem, stem + 'ам', np, stem + 'ами', stem + 'ах'];
}

/** The 12 forms in SLOTS order, lowercase, without stress marks; null for a fixed word */
export function nounForms(one: string, many?: string): string[] | null {
  const words = lower(stressOf(one).plain).split(' ');
  const head = words[0] ?? '';
  const tail = words.slice(1).join(' ');
  const cls = headClass(head);
  if (cls === 'fixed' || !head) return null;
  const manyHead = many ? lower(stressOf(many).plain).split(' ')[0] : undefined;
  const forms = cls === 'm' ? masculine(head, manyHead) : feminine(head, manyHead);
  return forms.map((f) => (tail ? `${f} ${tail}` : f));
}

/** The first slot whose form is this word (case ignored), -1 when it is none of them */
export function slotOf(forms: string[], word: string): number {
  return forms.indexOf(word.toLowerCase());
}

export const SLOT_COUNT = SLOTS.length;

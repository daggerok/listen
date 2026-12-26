/// <reference lib="esnext" />
// Terms in translation (design sections 2 and 3). Before translation every term of a sentence is swapped for a stand-in
// noun of its gender (protect), after it the stand-in's Russian forms become markers ⟦call:gp⟧ (restore), which are
// stored; on the way to the page and the voice a marker becomes the listener's word in that form (render), so a new
// spelling shows at once without translating again
import type { TranslatePort } from '../translation';
import { SLOTS, type Term } from './model';
import { nounClass, nounForms, slotOf, stressOf, type NounClass } from './ru-noun';
import type { StandIn } from './stand-ins';

export type Hit = { at: number; length: number; term: Term; plural: boolean; capital: boolean };
export type Protected = { term: Term; standIn: StandIn };

// "He calls his broker and puts on a trade": a term that is also a verb is skipped after these words or before these
const VERB_BEFORE = ['to', 'i', 'you', 'we', 'they', 'he', 'she', 'it', 'who', 'that', 'which', 'will', 'would', 'can', 'could', 'may', 'might', 'must', 'should', 'not', "don't", "doesn't", "didn't"];
const VERB_AFTER = ['it', 'them', 'him', 'her', 'us', 'on', 'in', 'into', 'up', 'off', 'out', 'for', 'simply', 'together', 'away', 'back'];

// "two lots of 100 shares" counts contract lots, "lots of money" only means "much". "her", "all", "some" and "that"
// are not here: "gave her lots of money", "wish you all lots of luck"
const COUNTERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'dozen', 'few', 'several', 'many', 'more', 'both', 'the', 'these', 'those', 'his', 'their', 'my', 'our', 'your', 'its'];

const isMuch = (head: string, tail: string): boolean => {
  if (/^\s+and\s+lots\s+of\b/i.test(tail)) return true;
  // "it trades in lots of 100" is the contract lot
  if (!/^\s+of\b(?!\s+\d)/i.test(tail)) return false;
  const word = (/([A-Za-z0-9']+)\s*$/.exec(head)?.[1] ?? '').toLowerCase();
  return !/\d/.test(word) && COUNTERS.indexOf(word) < 0;
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const WORD_BEFORE = /([A-Za-z']+)\s*$/;
const WORD_AFTER = /^\s*([A-Za-z']+)/;
const CYRILLIC_WORD = new RegExp('[\\p{L}]+', 'gu');

/** The terms of a sentence, longest first, no overlaps, in text order */
export function findTerms(sentence: string, terms: Term[]): Hit[] {
  const taken: Hit[] = [];
  terms.slice().sort((a, b) => b.en.length - a.en.length).forEach((term) => {
    const re = new RegExp(`(?<![A-Za-z'-])(${escape(term.en.trim()).replace(/\s+/g, '\\s+')})(s|es)?(?:'s)?(?![A-Za-z-])`, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(sentence))) {
      const at = m.index;
      const length = m[0].length;
      if (taken.some((h) => at < h.at + h.length && h.at < at + length)) continue;
      const before = (WORD_BEFORE.exec(sentence.slice(0, at))?.[1] ?? '').toLowerCase();
      const after = (WORD_AFTER.exec(sentence.slice(at + length))?.[1] ?? '').toLowerCase();
      if (term.verbToo && (VERB_BEFORE.indexOf(before) >= 0 || VERB_AFTER.indexOf(after) >= 0)) continue;
      // "a lot of money", "a whole lot" are not the contract lot; "a lot size" is
      if (term.en.toLowerCase() === 'lot' && !m[2] && (before === 'a' || before === 'whole') && after !== 'size') continue;
      if (term.en.toLowerCase() === 'lot' && m[2] && isMuch(sentence.slice(0, at), sentence.slice(at + length))) continue;
      const first = m[0].charAt(0);
      taken.push({ at, length, term, plural: !!m[2], capital: first !== first.toLowerCase() });
    }
  });
  return taken.sort((a, b) => a.at - b.at);
}

const classOf = (t: Term): NounClass => (t.forms && t.forms.length === SLOTS.length ? (nounClass(t.one) === 'f' ? 'f' : 'm') : nounClass(t.one));

/** The sentence with its terms swapped for stand-ins of their gender (the same term, the same stand-in); terms beyond
 * the pool or with a fixed Russian word stay as they are */
export function protect(sentence: string, terms: Term[], pool: StandIn[]): { text: string; slots: Protected[] } {
  const hits = findTerms(sentence, terms);
  const slots: Protected[] = [];
  const free = pool.slice();
  // stand-ins in text order, then the swaps from the end so the positions hold
  hits.forEach((h) => {
    if (slots.some((s) => s.term === h.term)) return;
    const cls = classOf(h.term);
    if (cls === 'fixed') return;
    const i = free.findIndex((s) => s.cls === cls);
    const standIn = free[i];
    if (i < 0 || !standIn) return;
    free.splice(i, 1);
    slots.push({ term: h.term, standIn });
  });
  let text = sentence;
  hits.slice().reverse().forEach((h) => {
    const slot = slots.find((s) => s.term === h.term);
    if (!slot) return;
    const word = h.plural ? slot.standIn.enMany : slot.standIn.en;
    text = text.slice(0, h.at) + (h.capital ? word.charAt(0).toUpperCase() + word.slice(1) : word) + text.slice(h.at + h.length);
  });
  // "an option" -> "a tractor": the article follows the stand-in
  const words = slots.map((s) => `${s.standIn.en}|${s.standIn.enMany}`).join('|');
  if (words) text = text.replace(new RegExp(`\\b(a|an|A|An) (${words})\\b`, 'gi'), (_m, art: string, w: string) => {
    const an = /^[aeiou]/i.test(w);
    const a = art.charAt(0) === 'A' ? 'A' : 'a';
    return `${a}${an ? 'n' : ''} ${w}`;
  });
  return { text, slots };
}

const markerOf = (en: string, slot: number, capital: boolean) => {
  const code = SLOTS[slot] ?? 'ns';
  return `⟦${en.toLowerCase()}:${capital ? code.charAt(0).toUpperCase() + code.charAt(1) : code}⟧`;
};

/** The model's output with every form of a stand-in replaced by a marker; not ok when a stand-in did not come back or
 * came back inside another word ("тракторный") or untranslated, then the sentence is translated again plainly */
export function restore(output: string, slots: Protected[]): { text: string; ok: boolean } {
  let ok = true;
  let text = output;
  slots.forEach(({ term, standIn }) => {
    const forms = nounForms(standIn.ru) ?? [standIn.ru];
    const stem = standIn.ru.slice(0, Math.max(4, standIn.ru.length - 2));
    let found = 0;
    text = text.replace(CYRILLIC_WORD, (w) => {
      const slot = slotOf(forms, w);
      if (slot >= 0) { found += 1; return markerOf(term.en, slot, w.charAt(0) !== w.charAt(0).toLowerCase()); }
      if (w.toLowerCase().indexOf(stem) === 0) ok = false;
      return w;
    });
    if (!found || new RegExp(`\\b(${standIn.en}|${standIn.enMany})\\b`, 'i').test(text)) ok = false;
  });
  return { text, ok };
}

const MARKER = /⟦([^:⟧]+):([A-Za-z]{2})⟧/g;

/** The listener's word of a term in a slot: its own forms, the rule forms, or the word as typed */
export function termForm(term: Term, slot: number): string {
  const forms = term.forms && term.forms.length === SLOTS.length ? term.forms.map((x) => stressOf(x).plain) : nounForms(term.one, term.many);
  if (forms) return forms[slot] ?? stressOf(term.one).plain;
  const plural = slot >= 6;
  return stressOf(plural && term.many ? term.many : term.one).plain;
}

/** How the app will say a term in other cases, for the form under it: "нет коллов, к коллам, с коллами" */
export function previewForms(term: Term): string {
  return `нет ${termForm(term, 7)}, к ${termForm(term, 8)}, с ${termForm(term, 10)}`;
}

/** Markers -> the listener's words in their forms; a marker of a term no longer in the list shows the English word */
export function render(stored: string, terms: Term[]): string {
  if (stored.indexOf('⟦') < 0) return stored;
  return stored.replace(MARKER, (_m, en: string, code: string) => {
    const term = terms.find((t) => t.en.toLowerCase() === en);
    const slot = SLOTS.indexOf(code.toLowerCase() as typeof SLOTS[number]);
    const word = term && slot >= 0 ? termForm(term, slot) : en;
    return code.charAt(0) !== code.charAt(0).toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
}

/** Which terms a block protects with which gender, "call:m,put:m"; '' when none. A change means "translate again" */
export function protectKey(blockText: string, terms: Term[]): string {
  const keys: string[] = [];
  findTerms(blockText, terms).forEach((h) => {
    const cls = classOf(h.term);
    if (cls === 'fixed') return;
    const k = `${h.term.en.toLowerCase()}:${cls}`;
    if (keys.indexOf(k) < 0) keys.push(k);
  });
  return keys.sort().join(',');
}

/** A translator that protects the terms of English sentences; sentences that lose a stand-in go once more plainly */
export function withTerms(port: TranslatePort, words: () => Term[], pool: StandIn[]): TranslatePort {
  return {
    async translate(pair, texts) {
      const terms = words();
      if (pair !== 'en-ru' || !terms.length) return port.translate(pair, texts);
      const prot = texts.map((t) => protect(t, terms, pool));
      const out = await port.translate(pair, prot.map((p) => p.text));
      const result = out.map((o, i) => {
        const slots = prot[i]?.slots ?? [];
        return slots.length ? restore(o, slots) : { text: o, ok: true };
      });
      const failed = result.map((r, i) => (r.ok ? -1 : i)).filter((i) => i >= 0);
      if (failed.length) {
        const again = await port.translate(pair, failed.map((i) => texts[i] ?? ''));
        failed.forEach((i, k) => { result[i] = { text: again[k] ?? '', ok: true }; });
      }
      return result.map((r) => r.text);
    },
  };
}

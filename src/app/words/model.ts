/// <reference lib="esnext" />
// The words of a book (design: .claude/docs/repos/listen/terms-and-pronunciation.md section 6; owner 2026-12-03:
// "options ... опционы but sometimes wrongly - варианты", "calls ... звонки whih is wrong"). A stress mark is a capital
// vowel inside a Russian word ("коллЫ")
import type { Pair } from '../../engine/models';

/** An English term and its Russian word: one and many as typed; forms = all 12 forms when the rules cannot make them
 * (animate nouns, fleeting vowels); verbToo = the English word is also a verb (call, put) */
export type Term = { en: string; one: string; many?: string; sayOne?: string; sayMany?: string; verbToo?: boolean; forms?: string[] };
/** A wrong Russian word of the translation and the right one, tied to an English term of the same paragraph */
export type Fix = { en?: string; wrong: string; right: string; wrongForms?: string[] };
/** A text said differently than written ("P/L" -> "прибыль и убыток") */
export type SayRule = { text: string; say: string };
/** signs: English words that mark a book of this kind; a book with many of them is offered the set */
export type WordSet = { id: string; name: string; pair: Pair; terms: Term[]; fixes: Fix[]; say: SayRule[]; signs?: string[] };
/** What a book uses: the ids of ready sets switched on and the listener's own entries */
/** asked: ids of ready sets already offered for this book, so the offer is made once */
export type BookWords = { sets: string[]; terms: Term[]; fixes: Fix[]; say: SayRule[]; asked?: string[] };

/** The 12 slots of a noun: case (n g d a i p) and number (s p), in this order */
export const SLOTS = ['ns', 'gs', 'ds', 'as', 'is', 'ps', 'np', 'gp', 'dp', 'ap', 'ip', 'pp'] as const;
export type Slot = typeof SLOTS[number];

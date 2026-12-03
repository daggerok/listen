/// <reference lib="esnext" />
// Stand-in nouns (design section 1): before translation a term of the book is swapped for one of these, the model
// translates and inflects it reliably ("two tractors" -> "два трактора"), and the stand-in is then swapped back for
// the listener's word in the same form. Every word here came back right in all of Fable's trial sentences ("vase"
// did not and is left out). Checked again 2026-12-03 in 8 sentence frames on the real model: all of these 8 of 8; "lamp"
// turned into фонарь and огонь, "planet" was lost once, "submarine" is two words, so they are left out. A stand-in that
// occurs in the book itself is not used for that book
export type StandIn = { en: string; enMany: string; ru: string; cls: 'm' | 'f' };

const m = (en: string, ru: string, enMany = en + 's'): StandIn => ({ en, enMany, ru, cls: 'm' });
const f = (en: string, ru: string, enMany = en + 's'): StandIn => ({ en, enMany, ru, cls: 'f' });

export const STAND_INS: StandIn[] = [
  m('tractor', 'трактор'), m('microscope', 'микроскоп'), m('magnet', 'магнит'), m('telescope', 'телескоп'),
  m('thermometer', 'термометр'), m('barometer', 'барометр'), m('compass', 'компас', 'compasses'), m('periscope', 'перископ'),
  m('carburetor', 'карбюратор'), m('accordion', 'аккордеон'), m('saxophone', 'саксофон'), m('bicycle', 'велосипед'), m('helicopter', 'вертолет'),
  f('pyramid', 'пирамида'), f('guitar', 'гитара'), f('rocket', 'ракета'), f('comet', 'комета'),
];

/** The stand-ins this book can use: none whose English or Russian word occurs in its text */
export function freeStandIns(docText: string, pool: StandIn[] = STAND_INS): StandIn[] {
  const text = docText.toLowerCase();
  return pool.filter((s) => text.indexOf(s.en) < 0 && text.indexOf(s.ru.slice(0, -1)) < 0);
}

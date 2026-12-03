/// <reference lib="esnext" />
// Rules of the library home (drawing in ui/Library.tsx): which text leads the page, and the colour of a cover
import type { DocMeta } from './library';

/**
 * The home page leads with one text, the hero: the one that is open now, else the one opened last (the list comes
 * last opened first). The others follow as a plain list
 */
export function heroOf(list: DocMeta[], current: string | null): { hero: DocMeta | null; rest: DocMeta[] } {
  const hero = list.find((m) => m.id === current) ?? list[0] ?? null;
  return { hero, rest: hero ? list.filter((m) => m.id !== hero.id) : [] };
}

/** A text has no cover picture, so its tile gets a colour of its own: a hue 0..359 that stays the same for an id */
export function coverHue(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}

/** The letter on the cover tile: the first letter or digit of the title, upper case; a dot for a title without one */
export function coverLetter(title: string): string {
  const m = /[A-Za-zА-Яа-яЁё0-9]/.exec(title);
  return m ? m[0].toUpperCase() : '·';
}

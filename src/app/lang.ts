/// <reference lib="esnext" />
// Language of a text by the script of its letters (plan section 3): Cyrillic over half -> ru, Latin over half -> en
import type { Lang } from '../doc/model';

// Unicode letter classes need the u flag; built with new RegExp because the owner's IDE checks files as ES5, where a
// /.../u literal is an error (TS1501)
const LETTERS = new RegExp('\\p{L}', 'gu');

export function detectLang(text: string): Lang {
  let cyr = 0;
  let lat = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if ((c >= 0x0400 && c <= 0x04ff)) cyr += 1;
    else if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || (c >= 0xc0 && c <= 0x24f)) lat += 1;
  }
  const all = cyr + lat;
  if (!all) return 'other';
  if (cyr / all > 0.5) return 'ru';
  if (lat / all > 0.5) return 'en';
  return 'other';
}

/** The language a block is read in: its own when it has at least 20 letters of one script, else the document's */
export function blockLang(text: string, docLang: Lang): Lang {
  const letters = (text.match(LETTERS) ?? []).length;
  if (letters < 20) return docLang;
  const own = detectLang(text);
  return own === 'other' ? docLang : own;
}

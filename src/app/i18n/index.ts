/// <reference lib="esnext" />
// English and Russian UI (pattern i18n-en-ru, copied from mykplan-adp src/app/i18n): the key IS the English text,
// t('Settings') shows it as is in English and looks it up in RU in Russian; a missing line falls back to English.
// Placeholders: t('Page {n} of {m}', { n, m }). Keys must be plain literals: i18n.test.ts checks every t('...') in src
import { createStore } from '../../shared/store';
import { RU } from './ru';

export type UiLang = 'en' | 'ru';
export const LANG_FLAGS: Record<UiLang, string> = { en: '🇺🇸', ru: '🇷🇺' };
export const LANG_KEY = 'listen.lang';

const read = (): UiLang => {
  try { const v = globalThis.localStorage?.getItem(LANG_KEY); return v === 'ru' ? 'ru' : 'en'; } catch { return 'en'; }
};

export const lang = createStore<UiLang>(read());

export function setLang(next: UiLang): void {
  try { globalThis.localStorage?.setItem(LANG_KEY, next); } catch { /* private window: this session only */ }
  try { document.documentElement.lang = next; } catch { /* tests */ }
  lang.set(next);
}

export function t(text: string, params?: Record<string, string | number>): string {
  let out = lang.get() === 'ru' ? RU[text] ?? text : text;
  if (params) Object.keys(params).forEach((k) => { out = out.split(`{${k}}`).join(String(params[k])); });
  return out;
}

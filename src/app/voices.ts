/// <reference lib="esnext" />
// Choice of a system voice (plan section 4.2). Voices with localService false (Chrome "Google ...", Edge "Online
// (Natural)") send the text to their provider: never picked by themselves, listed apart with a warning (owner Q5)
import type { Lang } from '../doc/model';

export type Voice = { voiceURI: string; name: string; lang: string; localService: boolean; default?: boolean };

/** "ru_RU" (Android), "ru-ru", "RU" -> "ru-RU"; the base language is the part before the dash */
export const normLang = (l: string) => {
  const [base = '', region = ''] = l.replace('_', '-').split('-');
  return region ? base.toLowerCase() + '-' + region.toUpperCase() : base.toLowerCase();
};
export const baseLang = (l: string) => normLang(l).split('-')[0] ?? '';

// macOS sound-effect voices (they sing, bubble or whisper): useless for reading a book, never listed
const NOVELTY = ['Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Good News', 'Jester', 'Organ', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox'];

export function voicesFor(voices: Voice[], lang: Lang): { local: Voice[]; online: Voice[] } {
  const want = lang === 'ru' ? 'ru' : 'en';
  const mine = voices.filter((v) => baseLang(v.lang) === want && NOVELTY.indexOf(v.name) < 0).sort((a, b) => a.name.localeCompare(b.name));
  return { local: mine.filter((v) => v.localService), online: mine.filter((v) => !v.localService) };
}

/** The saved voice when it is still there, else a local voice of the language (US English and the system default first) */
export function pickVoice(voices: Voice[], lang: Lang, saved: string): Voice | null {
  const savedVoice = saved ? voices.find((v) => v.voiceURI === saved) : undefined;
  if (savedVoice) return savedVoice;
  const { local } = voicesFor(voices, lang);
  const prefer = lang === 'ru' ? 'ru-RU' : 'en-US';
  return local.find((v) => normLang(v.lang) === prefer && v.default)
    ?? local.find((v) => normLang(v.lang) === prefer)
    ?? local.find((v) => v.default)
    ?? local[0]
    ?? null;
}

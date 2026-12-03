/// <reference lib="esnext" />
// Choice of a system voice (plan section 4.2). Voices with localService false (Chrome "Google ...", Edge "Online
// (Natural)") send the text to their provider and are listed apart with a warning (owner Q5). Exception, owner
// 2026-12-03 ("default voice this, i like it"): Chrome's Google UK English Male is the default English voice where
// the browser has it; nothing else online is picked by itself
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

// Gender of a voice (owner 2026-12-03: "show 🌐 voices first with male or female labels"). The Web Speech API does not
// say it, so it comes from a table of known English and Russian voices: Chrome's Google voices by full name, Edge's
// Microsoft voices ("Microsoft Dmitry Online (Natural) - Russian (Russia)", Windows "Microsoft Irina Desktop") and the
// Apple voices of macOS and iOS ("Yuri", "Milena (Enhanced)") by first name. Voices not in the table get no label
export type Gender = 'male' | 'female';
const GOOGLE: Record<string, Gender> = {
  'Google UK English Male': 'male', 'Google UK English Female': 'female', 'Google US English': 'female', 'Google русский': 'female',
};
const MALE = [
  // Microsoft (Edge online and Windows)
  'Abeo', 'Andrew', 'Brian', 'Chilemba', 'Christopher', 'Connor', 'David', 'Dmitry', 'Elimu', 'Eric', 'George', 'Guy', 'James', 'Liam', 'Luke',
  'Mark', 'Mitchell', 'Pavel', 'Prabhat', 'Roger', 'Ryan', 'Sam', 'Steffan', 'Thomas', 'Wayne', 'William',
  // Apple
  'Aaron', 'Alex', 'Arthur', 'Bruce', 'Daniel', 'Eddy', 'Evan', 'Fred', 'Gordon', 'Grandpa', 'Junior', 'Lee', 'Nathan', 'Oliver', 'Ralph',
  'Reed', 'Rishi', 'Rocko', 'Tom', 'Yuri',
];
const FEMALE = [
  'Ana', 'Aria', 'Asilia', 'Ava', 'Clara', 'Emily', 'Emma', 'Ezinne', 'Hazel', 'Imani', 'Irina', 'Jenny', 'Leah', 'Libby', 'Luna', 'Maisie',
  'Michelle', 'Molly', 'Natasha', 'Neerja', 'Rosa', 'Sonia', 'Susan', 'Svetlana', 'Yan', 'Zira',
  'Agnes', 'Allison', 'Flo', 'Fiona', 'Grandma', 'Isha', 'Karen', 'Kate', 'Kathy', 'Katya', 'Milena', 'Moira', 'Nicky', 'Princess', 'Samantha',
  'Sandy', 'Sangeeta', 'Serena', 'Shelley', 'Tessa', 'Veena', 'Vicki', 'Victoria', 'Zoe',
];

export function voiceGender(v: Pick<Voice, 'name'>): Gender | null {
  const google = GOOGLE[v.name];
  if (google) return google;
  const first = (v.name.replace(/^Microsoft\s+/, '').split(/[\s(]/)[0] ?? '').replace(/Multilingual$/, '');
  if (MALE.indexOf(first) >= 0) return 'male';
  if (FEMALE.indexOf(first) >= 0) return 'female';
  return null;
}

/** Voices proven by an ear test to say a word with U+0301 after a vowel with the stress there (design 4.4). Empty
 * until tested: macOS Milena ignores the mark (2026-12-03), others are not checked yet */
export const ACCENT_VOICES: string[] = [];
export const obeysAccent = (v: Pick<Voice, 'name'> | null | undefined): boolean => !!v && ACCENT_VOICES.indexOf(v.name) >= 0;

/** The owner's default voices by name, used when the browser has them and nothing is saved */
export const PREFERRED: Record<'en' | 'ru', string[]> = { en: ['Google UK English Male'], ru: [] };

/** The saved voice when it is still there, else the preferred one, else a local voice of the language (US English and
 * the system default first) */
export function pickVoice(voices: Voice[], lang: Lang, saved: string): Voice | null {
  const savedVoice = saved ? voices.find((v) => v.voiceURI === saved) : undefined;
  if (savedVoice) return savedVoice;
  const preferred = PREFERRED[lang === 'ru' ? 'ru' : 'en'].map((n) => voices.find((v) => v.name === n)).find(Boolean);
  if (preferred) return preferred;
  const { local } = voicesFor(voices, lang);
  const prefer = lang === 'ru' ? 'ru-RU' : 'en-US';
  return local.find((v) => normLang(v.lang) === prefer && v.default)
    ?? local.find((v) => normLang(v.lang) === prefer)
    ?? local.find((v) => v.default)
    ?? local[0]
    ?? null;
}

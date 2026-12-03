/// <reference lib="esnext" />
// Sentences for the codes the pure code returns (pattern i18n-en-ru: pure code returns codes, the UI translates)
import { t } from '../app/i18n';
import type { ExtractProblem } from '../doc/model';
import { sizeParts } from '../app/library';

export function problemText(p: ExtractProblem): string {
  switch (p) {
    case 'scanned': return t('This PDF is pictures of pages (a scan). Listen cannot read pictures yet. Open a PDF with text, or paste the text.');
    case 'empty': return t('There is no text to read in this file.');
    case 'unsupported': return t('This file type is not supported yet. Open a PDF or a text file (TXT, MD), or paste the text.');
    case 'too-big': return t('The file is over 200 MB.');
    default: return t('This file could not be read. It may be damaged or locked with a password.');
  }
}

export function durationText(h: number, m: number): string {
  if (h > 0) return t('{h} h {m} min left', { h, m: String(m).padStart(2, '0') });
  if (m > 0) return t('{m} min left', { m });
  return t('Less than a minute left');
}

/** The player's error code -> what to do. 'no-start' comes from the watchdog of the system speech port */
export function speechErrorText(error: string): string {
  switch (error) {
    case 'no-start': return t('The browser voice did not start. Chrome on a Mac sometimes hangs its voice for every site until it is restarted: quit Chrome completely (⌘Q) and open it again, or open this page in Safari. Then press ▶.');
    case 'translate': return t('The translation stopped. Press ▶ to try again.');
    case 'not-allowed': return t('The browser did not allow the voice to start. Press ▶ again.');
    case 'voice-unavailable':
    case 'language-unavailable': return t('This voice is not available. Pick another voice in ⚙️ Settings and press ▶.');
    default: return t('The voice stopped with an error: {error}. Press ▶ to try again.', { error });
  }
}

/** Bytes as "2.1 MB" in the UI language */
export function sizeText(bytes: number): string {
  const p = sizeParts(bytes);
  if (p.unit === 'GB') return t('{n} GB', { n: p.n });
  if (p.unit === 'MB') return t('{n} MB', { n: p.n });
  return t('{n} KB', { n: p.n });
}

/// <reference lib="esnext" />
// Sentences for the codes the pure code returns (pattern i18n-en-ru: pure code returns codes, the UI translates)
import { t } from '../app/i18n';
import type { ExtractProblem } from '../doc/model';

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

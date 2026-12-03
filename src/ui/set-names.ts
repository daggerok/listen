/// <reference lib="esnext" />
import { t } from '../app/i18n';
import type { WordSet } from '../app/words/model';

// the shown name of a ready set (t() takes literals only, so the i18n scan sees every text)
const SET_NAMES: Record<string, () => string> = { 'finance-options': () => t('Finance: options') };

export const setName = (s: WordSet): string => SET_NAMES[s.id]?.() ?? s.name;

/// <reference lib="esnext" />
import { t } from '../app/i18n';
import type { WordSet } from '../app/words/model';
import { setName } from './set-names';

// The note under the translation switch when a book dense with option words got the finance set by itself (owner
// 2026-12-03: "Длинный звонок P/L" was translated and spoken with the set off): one tap turns it off again
export function WordsOffer({ sets, onOk, onOff }: { sets: WordSet[]; onOk: () => void; onOff: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft px-3 py-2 text-sm" role="status" data-words-offer>
      <span className="min-w-0 flex-1">📖 {t('This book is about options, so its words are on: {names}', { names: sets.map(setName).join(', ') })}</span>
      <button type="button" className="btn sm primary" onClick={(e) => { e.currentTarget.blur(); onOk(); }}>{t('OK')}</button>
      <button type="button" className="btn sm" onClick={(e) => { e.currentTarget.blur(); onOff(); }}>{t('Turn off')}</button>
    </div>
  );
}

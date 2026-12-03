/// <reference lib="esnext" />
import { t } from '../app/i18n';

// The one-time offer under the translation switch: a book dense with option words gets the finance set in one tap
export function WordsOffer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft px-3 py-2 text-sm" role="status" data-words-offer>
      <span className="min-w-0 flex-1">📖 {t('This book looks like it is about options. Turn on the finance words?')}</span>
      <button type="button" className="btn sm primary" onClick={(e) => { e.currentTarget.blur(); onYes(); }}>{t('Turn on')}</button>
      <button type="button" className="btn sm" onClick={(e) => { e.currentTarget.blur(); onNo(); }}>{t('No, thanks')}</button>
    </div>
  );
}

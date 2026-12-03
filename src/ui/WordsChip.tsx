/// <reference lib="esnext" />
import { t } from '../app/i18n';

// The way to 📖 Words from the translation row under the title: how many terms the translation keeps, a dot when
// translated paragraphs wait for Apply
export function WordsChip({ count, stale, open, onOpen }: { count: number; stale: number; open: boolean; onOpen: () => void }) {
  const label = t('Words of this book for the translation');
  return (
    <button type="button" className={`btn sm relative ${open ? 'on' : ''}`} title={label} aria-label={label} aria-expanded={open} aria-controls="words-wrap"
      data-words-chip onClick={(e) => { e.currentTarget.blur(); onOpen(); }}>
      <span aria-hidden="true">📖</span>{t('Words')}{count > 0 && <span className="rounded-full bg-accent-soft px-1.5 text-xs font-bold text-accent">{count}</span>}
      {stale > 0 && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-amber-500" aria-hidden="true" />}
    </button>
  );
}

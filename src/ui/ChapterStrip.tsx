/// <reference lib="esnext" />
import { t } from '../app/i18n';

// The chapter on screen, kept under the toolbar on a phone and a tablet (a wide screen has the sidebar instead):
// its title between previous and next chapter; a tap on the title opens the whole list (📑 Contents)
export function ChapterStrip({ title, index, count, open, onPrev, onNext, onOpen }: {
  title: string; index: number; count: number; open: boolean; onPrev: () => void; onNext: () => void; onOpen: () => void;
}) {
  return (
    <nav className="flex items-center gap-1 border-t border-line px-2 py-0.5 sm:px-4 lg:hidden" aria-label={t('Chapter')} data-chapter-strip>
      <button type="button" className="tb !flex-none text-2xl" disabled={index <= 0} onClick={(e) => { e.currentTarget.blur(); onPrev(); }} aria-label={t('Previous chapter')} title={t('Previous chapter')}>‹</button>
      <button type="button" className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-2 leading-tight transition-colors hover:bg-sunk" aria-expanded={open} title={t('Contents')}
        onClick={(e) => { e.currentTarget.blur(); onOpen(); }}>
        <span className="max-w-full truncate text-sm font-semibold">{title}</span>
        <span className="text-[11px] text-dim">{t('{n} of {m}', { n: index + 1, m: count })} ▾</span>
      </button>
      <button type="button" className="tb !flex-none text-2xl" disabled={index >= count - 1} onClick={(e) => { e.currentTarget.blur(); onNext(); }} aria-label={t('Next chapter')} title={t('Next chapter')}>›</button>
    </nav>
  );
}

/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { hm } from '../app/reading';
import type { Status } from '../app/player';
import { durationText } from './messages';

// The bar at the bottom: previous and next sentence around a big play button, the speed chip, progress and time left.
// Phone-first: one hand, targets of at least 44 px (plan section 5.3)
export function PlayerBar({ status, waiting, progress, secondsLeft, rate, onToggle, onPrev, onNext, onRate, chapterTitle }: {
  status: Status; waiting: boolean; progress: number; secondsLeft: number; rate: number; chapterTitle: string;
  onToggle: () => void; onPrev: () => void; onNext: () => void; onRate: () => void;
}) {
  const playing = status === 'playing';
  const { h, m } = hm(secondsLeft);
  const facts = waiting ? t('Translating this paragraph…') : `${Math.round(progress * 100)}% · ${durationText(h, m)}`;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-slate-700 dark:bg-slate-900/95" data-player-bar>
      <div className="h-1 bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={t('Progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <div className="h-full bg-indigo-600 transition-[width] dark:bg-indigo-400" style={{ width: `${(progress * 100).toFixed(2)}%` }} />
      </div>
      <div className="flex w-full items-center gap-2 px-3 py-2 sm:px-6">
        {/* on a phone an empty left column keeps the play button in the middle */}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="hidden truncate text-sm font-medium sm:block">{chapterTitle}</span>
          <span className="hidden text-xs text-slate-500 sm:block dark:text-slate-400" data-waiting={waiting || undefined}>{facts}</span>
        </div>
        <div className="flex flex-none items-center justify-center gap-3">
          <button type="button" className="tb size-12 text-xl" title={t('Previous sentence')} aria-label={t('Previous sentence')} onClick={onPrev}>⏮</button>
          <button type="button" data-play={playing ? 'playing' : 'paused'} onClick={onToggle}
            className="flex size-14 items-center justify-center rounded-full bg-indigo-600 text-2xl text-white shadow-md transition hover:bg-indigo-500 active:scale-95"
            title={playing ? t('Pause') : t('Play')} aria-label={playing ? t('Pause') : t('Play')}>
            {playing ? '⏸' : '▶'}
          </button>
          <button type="button" className="tb size-12 text-xl" title={t('Next sentence')} aria-label={t('Next sentence')} onClick={onNext}>⏭</button>
        </div>
        <div className="flex flex-1 justify-end">
          <button type="button" className="btn sm min-w-14 tabular-nums" onClick={onRate} title={t('Speed: click for the next one')} aria-label={t('Speed: click for the next one')} data-rate>{rate}×</button>
        </div>
      </div>
      <div className="px-3 pb-1 text-center text-xs text-slate-500 sm:hidden dark:text-slate-400">{facts}</div>
    </div>
  );
}

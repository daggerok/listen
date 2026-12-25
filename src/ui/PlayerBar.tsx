/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { hm } from '../app/reading';
import { watchPageFoot } from '../app/scroll-fade';
import type { Status } from '../app/player';
import type { Jump } from '../app/jumps';
import { ChapterIcon, ParagraphIcon, PauseIcon, PlayIcon, SentenceIcon } from './icons';
import { Meter } from './Meter';
import { durationText } from './messages';

// The player: a card that floats over the bottom of the reader. Progress on top, then a big play button with three
// pairs of jumps around it, the nearest by a sentence, the next by a paragraph, the outer by a chapter (app/jumps);
// the speed chip and the time left (on a phone under the buttons). One hand, targets of 44 px (plan section 5.3)
const JUMP = 'tb !size-11 !flex-initial !rounded-full';

export function PlayerBar({ status, waiting, progress, secondsLeft, rate, onToggle, onPrev, onNext, onJump, onRate, chapterTitle }: {
  status: Status; waiting: boolean; progress: number; secondsLeft: number; rate: number; chapterTitle: string;
  onToggle: () => void; onPrev: () => void; onNext: () => void; onJump: (jump: Jump) => void; onRate: () => void;
}) {
  const playing = status === 'playing';
  const { h, m } = hm(secondsLeft);
  const facts = waiting ? t('Translating this paragraph…') : `${Math.round(progress * 100)}% · ${durationText(h, m)}`;
  return (
    <div ref={watchPageFoot} data-page-foot className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4" data-player-bar>
      <div className="pointer-events-auto flex w-full flex-col gap-1 rounded-[1.75rem] border border-line bg-card/90 px-4 pb-2 pt-3 shadow-float backdrop-blur-xl sm:px-5 sm:pb-3">
        <Meter value={progress} label={t('Progress')} className="!h-1" />
        <div className="flex flex-col gap-1 pt-1 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-3">
          <div className="flex items-center justify-center sm:order-2 sm:gap-1">
            <button type="button" className={JUMP} title={t('Previous chapter')} aria-label={t('Previous chapter')} data-jump="chapter-back" onClick={() => onJump('chapter-back')}><ChapterIcon /></button>
            <button type="button" className={JUMP} title={t('Previous paragraph')} aria-label={t('Previous paragraph')} data-jump="paragraph-back" onClick={() => onJump('paragraph-back')}><ParagraphIcon /></button>
            <button type="button" className={JUMP} title={t('Previous sentence')} aria-label={t('Previous sentence')} onClick={onPrev}><SentenceIcon /></button>
            <button type="button" data-play={playing ? 'playing' : 'paused'} onClick={onToggle}
              className="mx-1 flex size-14 flex-none items-center justify-center rounded-full bg-accent text-on-accent shadow-play transition hover:bg-accent-hi active:scale-95 sm:mx-2"
              title={playing ? t('Pause') : t('Play')} aria-label={playing ? t('Pause') : t('Play')}>
              {playing ? <PauseIcon size={28} /> : <PlayIcon size={28} />}
            </button>
            <button type="button" className={JUMP} title={t('Next sentence')} aria-label={t('Next sentence')} onClick={onNext}><SentenceIcon forward /></button>
            <button type="button" className={JUMP} title={t('Next paragraph')} aria-label={t('Next paragraph')} data-jump="paragraph-next" onClick={() => onJump('paragraph-next')}><ParagraphIcon forward /></button>
            <button type="button" className={JUMP} title={t('Next chapter')} aria-label={t('Next chapter')} data-jump="chapter-next" onClick={() => onJump('chapter-next')}><ChapterIcon forward /></button>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:contents">
            <div className="flex min-w-0 flex-1 flex-col sm:order-1">
              <span className="hidden truncate text-sm font-semibold sm:block">{chapterTitle}</span>
              <span className="truncate text-xs text-dim" data-waiting={waiting || undefined}>{facts}</span>
            </div>
            <div className="flex justify-end sm:order-3">
              <button type="button" className="btn sm min-w-14 !rounded-full tabular-nums" onClick={onRate} title={t('Speed: click for the next one')} aria-label={t('Speed: click for the next one')} data-rate>{rate}×</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

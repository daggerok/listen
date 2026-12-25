/// <reference lib="esnext" />
import { useEffect, useRef } from 'react';
import { t } from '../app/i18n';
import { percent } from '../app/library';
import { chapterOf, type Pos, type Reading } from '../app/reading';
import { watchScrollFade } from '../app/scroll-fade';
import { Toggle } from './Toggle';

// The chapters of the open text, one list for both places that show it: the 📑 Contents panel (with a switch per
// chapter, off = skipped when the book is read through; owner Q6) and the sidebar next to the text on a wide screen
// (side: no switches, the chapter on screen is kept in sight). Each row: the title, how much of it is read, a mark
// on the chapter being read; a click shows that chapter
export function ChapterList({ reading, pos, current, onGo, onSkip, side }: {
  reading: Reading; pos: Pos; current: number; onGo: (chapter: number) => void; onSkip?: (chapter: number, skip: boolean) => void; side?: boolean;
}) {
  const box = useRef<HTMLUListElement>(null);
  // only the sidebar scrolls by itself
  useEffect(() => (side ? watchScrollFade(box.current) : undefined), [side]);
  const chapters = reading.doc.chapters;
  const playing = chapterOf(chapters, pos.block);
  // the sidebar scrolls by itself (never the page) so the chapter on screen stays in sight
  useEffect(() => {
    const ul = box.current;
    const li = side ? ul?.querySelector<HTMLElement>('[aria-current="true"]') : null;
    if (!ul || !li) return;
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
  }, [side, current]);
  return (
    <ul ref={box} className={`relative flex flex-col ${side ? 'min-h-0 gap-0.5 overflow-y-auto overscroll-contain pr-1' : 'divide-y divide-line'}`}>
      {chapters.map((c, i) => {
        const skipped = reading.chapterSkipped(i);
        const on = i === current;
        const mark = side ? { 'data-toc-row': i } : { 'data-contents-row': i };
        return (
          <li key={i} className="flex items-center gap-2 py-0.5" aria-current={on ? 'true' : undefined} {...mark}>
            <button type="button" onClick={(e) => { e.currentTarget.blur(); onGo(i); }}
              className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl py-1.5 pr-2 text-left transition-colors ${c.level === 2 ? 'pl-6' : 'pl-3'} ${on ? 'bg-accent-soft text-accent' : skipped ? 'text-dim/70 hover:bg-sunk' : 'hover:bg-sunk'}`}>
              <span className="min-w-0 flex-1">
                <span className={`block ${side ? 'line-clamp-2 text-sm leading-snug' : 'truncate'} ${on || c.level === 1 ? 'font-semibold' : 'font-medium'}`}>{c.title}</span>
                <span className={`block text-xs ${on ? 'text-accent/80' : 'text-dim'}`}>{skipped ? t('skipped') : `${percent(reading.chapterProgress(i, pos))}%`}</span>
              </span>
              {i === playing && <span className="size-2 shrink-0 rounded-full bg-accent" title={t('Being read')} aria-label={t('Being read')} role="img" />}
            </button>
            {onSkip && <Toggle hideLabel label={t('Read "{title}" when reading through', { title: c.title })} checked={!skipped} onChange={(v) => onSkip(i, !v)} />}
          </li>
        );
      })}
    </ul>
  );
}

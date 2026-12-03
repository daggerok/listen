/// <reference lib="esnext" />
import { memo, useEffect, useRef } from 'react';
import { t } from '../app/i18n';
import type { Pos, Reading } from '../app/reading';

// The text of one chapter with every sentence clickable (plan section 7). Only the chapter in view is rendered
// (the largest chapter of the example book is about 700 sentences); the highlight class moves without a re-render

// version: how many blocks are translated, so a translated block shows up as it arrives
const Chapter = memo(function Chapter({ reading, from, to }: { reading: Reading; from: number; to: number; version: number }) {
  const out = [];
  for (let b = from; b < to; b += 1) {
    const block = reading.doc.blocks[b];
    if (!block) continue;
    if (reading.isPending(b)) {
      out.push(<p key={b} className="mb-4 font-sans text-[.85em] italic text-slate-400 dark:text-slate-500" data-pending><span data-s={`${b}:0`}>{t('Translating…')}</span></p>);
      continue;
    }
    const parts = reading.sentences(b).map((s, i) => (
      <span key={i} data-s={`${b}:${i}`}>{s}{' '}</span>
    ));
    const lang = reading.langOf(b);
    const langAttr = lang === 'other' ? undefined : lang;
    if (block.kind === 'h') out.push(<h2 key={b} lang={langAttr} className="mb-3 mt-8 font-sans text-[1.2em] font-bold leading-snug first:mt-0">{parts}</h2>);
    else if (block.kind === 'equation') out.push(<p key={b} className="my-2 text-center font-mono text-[.8em] text-slate-500"><span data-s={`${b}:0`}>({block.text})</span></p>);
    else if (block.kind === 'table') out.push(<p key={b} lang={langAttr} className="mb-4 rounded-lg bg-slate-100 p-2 font-sans text-[.8em] text-slate-600 dark:bg-slate-800 dark:text-slate-400" data-table>{parts}</p>);
    else if (block.kind === 'caption') out.push(<p key={b} lang={langAttr} className="mb-4 text-[.85em] italic text-slate-600 dark:text-slate-400">{parts}</p>);
    else out.push(<p key={b} lang={langAttr} className="mb-4">{parts}</p>);
  }
  return <>{out}</>;
});

export function Reader({ reading, version, chapter, pos, follow, onPick, onUserScroll, textSize }: {
  reading: Reading; version: number; chapter: number; pos: Pos; follow: boolean; onPick: (pos: Pos) => void; onUserScroll: () => void; textSize: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const chapters = reading.doc.chapters;
  const from = chapters[chapter]?.start ?? 0;
  const to = chapters[chapter + 1]?.start ?? reading.doc.blocks.length;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.querySelectorAll('.cur').forEach((n) => n.classList.remove('cur'));
    const cur = el.querySelector(`[data-s="${pos.block}:${pos.sent}"]`);
    if (!cur) return;
    cur.classList.add('cur');
    if (follow) {
      const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      cur.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
  }, [pos.block, pos.sent, chapter, follow, version]);

  return (
    <article ref={root} className="reader w-full font-serif leading-relaxed" style={{ ['--text-scale' as string]: textSize / 100 }}
      onWheel={onUserScroll} onTouchMove={onUserScroll}
      onClick={(e) => {
        const target = (e.target as HTMLElement).closest('[data-s]');
        const v = target?.getAttribute('data-s');
        if (!v) return;
        const [b, s] = v.split(':').map(Number);
        if (b !== undefined && s !== undefined) onPick({ block: b, sent: s });
      }}>
      {reading.chapterSkipped(chapter) && (
        <p className="mb-6 rounded-lg bg-amber-50 p-3 font-sans text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {t('This part is skipped when the book is read through. Tap a sentence to read it anyway.')}
        </p>
      )}
      <Chapter reading={reading} from={from} to={to} version={version} />
    </article>
  );
}

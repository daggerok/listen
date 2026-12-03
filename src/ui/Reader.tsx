/// <reference lib="esnext" />
import { memo, useEffect, useRef } from 'react';
import { t } from '../app/i18n';
import type { Pos, Reading } from '../app/reading';
import { Notice } from './Notice';
import { PdfFigure } from './PdfFigure';

// The text of one chapter with every sentence clickable (plan section 7). Only the chapter in view is rendered
// (the largest chapter of the example book is about 700 sentences); the highlight class moves without a re-render

// version: how many blocks are translated, so a translated block shows up as it arrives
const Chapter = memo(function Chapter({ reading, from, to }: { reading: Reading; from: number; to: number; version: number }) {
  const out = [];
  for (let b = from; b < to; b += 1) {
    const block = reading.doc.blocks[b];
    if (!block) continue;
    block.figs?.forEach((f, i) => out.push(<PdfFigure key={`f${b}.${i}`} fig={f} />));
    const after = () => block.figsAfter?.forEach((f, i) => out.push(<PdfFigure key={`a${b}.${i}`} fig={f} />));
    // a block not translated yet shows its original greyed (owner 2026-12-03), one piece the player waits on
    const pending = reading.isPending(b);
    const parts = pending ? <span data-s={`${b}:0`}>{block.text}</span> : reading.sentences(b).map((s, i) => (
      <span key={i} data-s={`${b}:${i}`}>{s}{' '}</span>
    ));
    const lang = reading.langOf(b); // from the text itself: the original language while it waits
    const langAttr = lang === 'other' ? undefined : lang;
    const wait = pending ? { 'data-pending': '', 'aria-busy': true, title: t('Translating…') } : {};
    const dim = pending ? ' opacity-45' : '';
    if (block.kind === 'h') out.push(<h2 key={b} lang={langAttr} {...wait} className={`mb-[.6em] mt-[1.8em] font-sans text-[1.25em] font-bold leading-snug tracking-tight first:mt-0${dim}`}>{parts}</h2>);
    else if (block.kind === 'equation') {
      // a formula as its picture from the page (owner 2026-12-03), its number beside it when the picture lacks it
      const label = block.text && !(block.formula ?? '').includes(`(${block.text})`) ? `(${block.text})` : '';
      if (block.pic) out.push(<div key={b} data-s={`${b}:0`} data-formula className="mx-auto my-3 flex w-fit max-w-full items-center justify-center gap-3 rounded-lg"><PdfFigure fig={block.pic} tight />{label && <span className="shrink-0 font-mono text-[.75em] text-dim">{label}</span>}</div>);
      else out.push(<p key={b} className="my-2 whitespace-pre-line text-center font-mono text-[.8em] text-dim"><span data-s={`${b}:0`}>{block.formula ? `${block.formula}${label ? ' ' + label : ''}` : `(${block.text})`}</span></p>);
    }
    else if (block.kind === 'table') out.push(<p key={b} lang={langAttr} {...wait} className={`mb-[1.1em] rounded-xl bg-sunk px-3 py-2 font-sans text-[.8em] text-dim${dim}`} data-table>{parts}</p>);
    else if (block.kind === 'caption') out.push(<p key={b} lang={langAttr} {...wait} className={`mb-[1.1em] text-[.85em] italic text-dim${dim}`}>{parts}</p>);
    else out.push(<p key={b} lang={langAttr} {...wait} className={`mb-[1.1em]${dim}`}>{parts}</p>);
    after();
  }
  return <>{out}</>;
});

export function Reader({ reading, version, chapter, pos, follow, onPick, onUserScroll, textSize }: {
  reading: Reading; version: number; chapter: number; pos: Pos; follow: boolean; onPick: (pos: Pos) => void; onUserScroll: () => void; textSize: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const chapters = reading.doc.chapters;
  const from = chapters[chapter]?.start ?? 0;
  const to = chapters[chapter + 1]?.start ?? reading.doc.blocks.length;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.querySelectorAll('.cur').forEach((n) => n.classList.remove('cur'));
    // the sentence, else its block (a block not translated yet is one piece)
    const cur = el.querySelector(`[data-s="${pos.block}:${pos.sent}"]`) ?? el.querySelector(`[data-s^="${pos.block}:"]`);
    if (!cur) return;
    cur.classList.add('cur');
    // the reader opens at the place being read at once; later moves glide
    const first = !placed.current;
    placed.current = true;
    if (follow || first) {
      const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      cur.scrollIntoView?.({ block: 'center', behavior: reduce || first ? 'auto' : 'smooth' });
    }
  }, [pos.block, pos.sent, chapter, follow, version]);

  return (
    <article ref={root} className="reader w-full font-serif" style={{ ['--text-scale' as string]: textSize / 100 }}
      onWheel={onUserScroll} onTouchMove={onUserScroll}
      onClick={(e) => {
        const target = (e.target as HTMLElement).closest('[data-s]');
        const v = target?.getAttribute('data-s');
        if (!v) return;
        const [b, s] = v.split(':').map(Number);
        if (b !== undefined && s !== undefined) onPick({ block: b, sent: s });
      }}>
      {reading.chapterSkipped(chapter) && (
        <div className="mb-6 font-sans"><Notice tone="warn">{t('This part is skipped when the book is read through. Tap a sentence to read it anyway.')}</Notice></div>
      )}
      <Chapter reading={reading} from={from} to={to} version={version} />
    </article>
  );
}

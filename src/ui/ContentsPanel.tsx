/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import { percent } from '../app/library';
import type { Pos, Reading } from '../app/reading';
import { Toggle } from './Toggle';

// The Contents panel: every chapter with how much of it is read, a switch per chapter (off = skipped when the book is
// read through; owner Q6), and for a PDF a jump to a page
export function ContentsPanel({ reading, pos, onGo, onSkip, onPage }: {
  reading: Reading; pos: Pos; onGo: (chapter: number) => void; onSkip: (chapter: number, skip: boolean) => void; onPage: (page: number) => void;
}) {
  const pages = reading.doc.pages ?? 0;
  const [page, setPage] = useState('');
  const n = Number(page);
  const valid = Number.isInteger(n) && n >= 1 && n <= pages;
  return (
    <div className="flex flex-col gap-3 text-sm">
      {pages > 0 && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (valid) { onPage(n); setPage(''); } }}>
          <label htmlFor="go-page">{t('Go to page')}</label>
          <input id="go-page" className="inp min-h-9 w-24 py-1" type="number" inputMode="numeric" min={1} max={pages} value={page} onChange={(e) => setPage(e.target.value)} />
          <span className="text-slate-500 dark:text-slate-400">{t('of {n}', { n: pages })}</span>
          <button type="submit" className="btn sm" disabled={!valid}>{t('Go')}</button>
        </form>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('A part switched off is skipped when the book is read through; tap its title to read it anyway.')}</p>
      <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-700">
        {reading.doc.chapters.map((c, i) => {
          const skipped = reading.chapterSkipped(i);
          return (
            <li key={i} className="flex items-center gap-2 py-1" data-contents-row={i}>
              <button type="button" className={`min-w-0 flex-1 rounded-lg px-1 py-1 text-left ${c.level === 2 ? 'pl-5' : ''} ${skipped ? 'text-slate-400 dark:text-slate-500' : ''}`}
                onClick={(e) => { e.currentTarget.blur(); onGo(i); }}>
                <span className="block truncate">{c.title}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{skipped ? t('skipped') : `${percent(reading.chapterProgress(i, pos))}%`}</span>
              </button>
              <Toggle hideLabel label={t('Read "{title}" when reading through', { title: c.title })} checked={!skipped} onChange={(on) => onSkip(i, !on)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

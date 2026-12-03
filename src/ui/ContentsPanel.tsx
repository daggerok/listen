/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import type { Pos, Reading } from '../app/reading';
import { ChapterList } from './ChapterList';

// The Contents panel: for a PDF a jump to a page, then every chapter with its switch (ChapterList)
export function ContentsPanel({ reading, pos, current, onGo, onSkip, onPage }: {
  reading: Reading; pos: Pos; current: number; onGo: (chapter: number) => void; onSkip: (chapter: number, skip: boolean) => void; onPage: (page: number) => void;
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
          <input id="go-page" className="inp !w-24" type="number" inputMode="numeric" min={1} max={pages} value={page} onChange={(e) => setPage(e.target.value)} />
          <span className="text-dim">{t('of {n}', { n: pages })}</span>
          <button type="submit" className="btn sm" disabled={!valid}>{t('Go')}</button>
        </form>
      )}
      <p className="text-xs leading-relaxed text-dim">{t('A part switched off is skipped when the book is read through; tap its title to read it anyway.')}</p>
      <ChapterList reading={reading} pos={pos} current={current} onGo={onGo} onSkip={onSkip} />
    </div>
  );
}

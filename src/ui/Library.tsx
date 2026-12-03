/// <reference lib="esnext" />
import { useState } from 'react';
import { lang as uiLang, t } from '../app/i18n';
import { percent, type DocMeta } from '../app/library';
import type { StorageInfo } from '../app/db';
import { sizeText } from './messages';
import { useStore } from './useStore';

// Home: every text opened in this browser, last opened first, with its place, size and a delete that asks inline
// (no browser dialog). Below the list: the space the site uses and whether the browser promised to keep it
export function Library({ list, info, lasting, current, onOpen, onDelete }: {
  list: DocMeta[]; info: StorageInfo | null; lasting: boolean; current: string | null;
  onOpen: (m: DocMeta) => void; onDelete: (m: DocMeta) => void;
}) {
  const language = useStore(uiLang);
  const [asking, setAsking] = useState<string | null>(null);
  const date = (ms: number) => new Date(ms).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <section className="flex w-full flex-col gap-2" data-library>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">📚 {t('Your texts')}</h2>
      <ul className="flex flex-col divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-800">
        {list.map((m) => {
          const facts = [m.lang === 'other' ? '' : m.lang.toUpperCase(), `${percent(m.progress)}%`, date(m.openedAt), sizeText(m.size), m.pages ? t('{n} pages', { n: m.pages }) : ''].filter(Boolean);
          return (
            <li key={m.id} className="flex items-center gap-2 px-3 py-2" data-library-row={m.id}>
              <button type="button" className="min-w-0 flex-1 rounded-lg px-1 py-1 text-left" onClick={(e) => { e.currentTarget.blur(); onOpen(m); }}>
                <span className="block truncate font-semibold">{m.id === current ? '▶ ' : ''}{m.title}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{facts.join(' · ')}</span>
                <span className="mt-1 block h-1 overflow-hidden rounded bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                  <span className="block h-full bg-indigo-500" style={{ width: `${percent(m.progress)}%` }} />
                </span>
              </button>
              {asking === m.id ? (
                <span className="flex shrink-0 items-center gap-1" role="group" aria-label={t('Delete {title}?', { title: m.title })}>
                  <button type="button" className="btn sm danger" onClick={() => { setAsking(null); onDelete(m); }}>{t('Delete')}</button>
                  <button type="button" className="btn sm" onClick={() => setAsking(null)}>{t('Cancel')}</button>
                </span>
              ) : (
                <button type="button" className="tb" title={t('Delete {title}', { title: m.title })} aria-label={t('Delete {title}', { title: m.title })}
                  onClick={(e) => { e.currentTarget.blur(); setAsking(m.id); }}>🗑️</button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-slate-500 dark:text-slate-400" data-storage>
        {!lasting ? t('This browser does not let Listen keep texts: they stay until the page is closed.')
          : info ? `${t('Space used: {used} of {quota}.', { used: sizeText(info.used), quota: sizeText(info.quota) })} ${info.persisted ? t('Kept until you delete it.') : t('The browser may clear it when space runs low.')}`
            : t('Texts stay in this browser until you delete them.')}
      </p>
    </section>
  );
}

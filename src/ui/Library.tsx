/// <reference lib="esnext" />
import { lang as uiLang, t } from '../app/i18n';
import { heroOf } from '../app/home';
import { percent, type DocMeta } from '../app/library';
import type { StorageInfo } from '../app/db';
import { Cover } from './Cover';
import { DeleteAsk } from './DeleteAsk';
import { Meter } from './Meter';
import { ModelFiles } from './ModelFiles';
import { sizeText } from './messages';
import { useStore } from './useStore';

// Home: every text opened in this browser. The one being read (else the one opened last) leads as a big card with
// Continue; the others follow as a list, last opened first. Each has its place, size and a delete that asks in place.
// Below: the space the site uses and whether the browser promised to keep it
export function Library({ list, info, lasting, current, onOpen, onDelete, onFreed }: {
  list: DocMeta[]; info: StorageInfo | null; lasting: boolean; current: string | null;
  onOpen: (m: DocMeta) => void; onDelete: (m: DocMeta) => void; onFreed: () => void;
}) {
  const language = useStore(uiLang);
  const date = (ms: number) => new Date(ms).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  const facts = (m: DocMeta) => [m.lang === 'other' ? '' : m.lang.toUpperCase(), date(m.openedAt), sizeText(m.size), m.pages ? t('{n} pages', { n: m.pages }) : ''].filter(Boolean).join(' · ');
  const { hero, rest } = heroOf(list, current);
  return (
    <section className="flex w-full flex-col gap-4" data-library>
      {hero && (
        <article className="flex flex-col gap-5 rounded-3xl border border-line bg-card p-5 shadow-card sm:flex-row sm:items-stretch sm:gap-7 sm:p-7" data-library-row={hero.id} data-hero>
          <Cover id={hero.id} title={hero.title} className="hidden w-36 rounded-2xl text-6xl shadow-card sm:flex" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex items-start gap-3">
              <Cover id={hero.id} title={hero.title} className="size-14 rounded-xl text-2xl sm:hidden" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-widest text-accent">{hero.progress > 0 ? t('Continue listening') : t('Start listening')}</p>
                <h2 className="mt-1 line-clamp-3 font-serif text-2xl font-semibold leading-tight sm:text-3xl" lang={hero.lang === 'other' ? undefined : hero.lang}>{hero.title}</h2>
              </div>
            </div>
            <p className="text-sm text-dim">{facts(hero)}</p>
            <div className="flex items-center gap-3">
              <Meter value={hero.progress} className="flex-1" />
              <span className="text-sm font-semibold tabular-nums">{percent(hero.progress)}%</span>
            </div>
            <div className="mt-auto flex items-center justify-between gap-2 pt-1">
              <button type="button" className="btn primary lg min-w-0 flex-1 sm:flex-none" data-continue onClick={(e) => { e.currentTarget.blur(); onOpen(hero); }}>
                <span aria-hidden="true">▶</span><span className="truncate">{hero.progress > 0 ? t('Continue') : t('Start')}</span>
              </button>
              <DeleteAsk key={hero.id} title={hero.title} onDelete={() => onDelete(hero)} />
            </div>
          </div>
        </article>
      )}
      {rest.length > 0 && (
        <>
          <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-dim">{t('Your texts')}</h2>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card shadow-card">
            {rest.map((m) => (
              <li key={m.id} className="flex items-center gap-1 py-1 pl-2 pr-2 transition-colors hover:bg-sunk/50 sm:pl-3" data-library-row={m.id}>
                <button type="button" className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-1 py-2 text-left" onClick={(e) => { e.currentTarget.blur(); onOpen(m); }}>
                  <Cover id={m.id} title={m.title} className="size-11 rounded-xl text-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold" lang={m.lang === 'other' ? undefined : m.lang}>{m.title}</span>
                    <span className="block truncate text-xs text-dim">{percent(m.progress)}% · {facts(m)}</span>
                    <Meter value={m.progress} className="mt-1.5 !h-1" />
                  </span>
                </button>
                <DeleteAsk title={m.title} onDelete={() => onDelete(m)} />
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="px-1 text-xs text-dim" data-storage>
        {!lasting ? t('This browser does not let Listen keep texts: they stay until the page is closed.')
          : info ? `${t('Space used: {used} of {quota}.', { used: sizeText(info.used), quota: sizeText(info.quota) })} ${info.persisted ? t('Kept until you delete it.') : t('The browser may clear it when space runs low.')}`
            : t('Texts stay in this browser until you delete them.')}
      </p>
      <ModelFiles onRemoved={onFreed} />
    </section>
  );
}

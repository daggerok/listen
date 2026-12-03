/// <reference lib="esnext" />
import { t } from '../app/i18n';
import type { BookWords, WordSet } from '../app/words/model';
import { Field } from './Field';
import { Toggle } from './Toggle';

// 📖 Words of the open book (design .claude/docs/repos/listen/terms-and-pronunciation.md section 5): ready sets of
// terms the translation keeps (options stay опционы, calls stay коллы). Switching a set changes the words at once;
// paragraphs translated with other terms are counted and translated again only after Apply

// the shown name of a ready set (t() takes literals only, so the i18n scan sees every text)
const SET_NAMES: Record<string, () => string> = { 'finance-options': () => t('Finance: options') };
export function WordsPanel({ sets, words, english, stale, onSet, onApply }: {
  sets: WordSet[]; words: BookWords; english: boolean; stale: number; onSet: (id: string, on: boolean) => void; onApply: () => void;
}) {
  return (
    <div className="grid gap-x-8 gap-y-6 text-sm md:grid-cols-2" data-words-panel>
      <Field label={t('Ready sets')} hint={english
        ? t('The translation keeps the terms of the book: options stay опционы, calls stay коллы. The words are kept with this book.')
        : t('Ready sets are for English books translated into Russian.')}>
        {english && sets.map((s) => (
          <Toggle key={s.id} label={`${SET_NAMES[s.id]?.() ?? s.name} · ${t('{n} terms', { n: s.terms.length })}`} checked={words.sets.indexOf(s.id) >= 0} onChange={(on) => onSet(s.id, on)} />
        ))}
      </Field>
      {stale > 0 && (
        <Field label={t('Translated paragraphs')}>
          <div className="flex flex-col gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-warn-ink sm:flex-row sm:items-center" data-words-stale>
            <p className="min-w-0 flex-1 leading-relaxed">{t('{n} translated paragraphs were made with other words. Apply translates them again from the place being read.', { n: stale })}</p>
            <button type="button" className="btn sm primary shrink-0" onClick={(e) => { e.currentTarget.blur(); onApply(); }}>{t('Apply')}</button>
          </div>
        </Field>
      )}
    </div>
  );
}

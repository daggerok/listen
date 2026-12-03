/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import type { BookWords, Fix, Term, WordSet } from '../app/words/model';
import { previewForms } from '../app/words/terms';
import { Field } from './Field';
import { FixForm } from './FixForm';
import { Toggle } from './Toggle';
import { WordForm } from './WordForm';
import { WordRow } from './WordRow';

// 📖 Words of the open book (design .claude/docs/repos/listen/terms-and-pronunciation.md section 5): ready sets of
// terms the translation keeps (options stay опционы, calls stay коллы), the listener's own terms and the fix list for
// wrong words of a kept translation. A new spelling or fix shows at once; paragraphs translated with other English
// terms are counted and translated again only after Apply

// the shown name of a ready set (t() takes literals only, so the i18n scan sees every text)
const SET_NAMES: Record<string, () => string> = { 'finance-options': () => t('Finance: options') };

type Editing = { kind: 'term'; was?: Term } | { kind: 'fix'; at?: number } | null;

export function WordsPanel({ sets, words, english, stale, onSet, onTerm, onDropTerm, onFix, onDropFix, onApply }: {
  sets: WordSet[]; words: BookWords; english: boolean; stale: number; onSet: (id: string, on: boolean) => void;
  onTerm: (term: Term, was?: string) => void; onDropTerm: (en: string) => void; onFix: (fix: Fix, at?: number) => void; onDropFix: (at: number) => void;
  onApply: () => void;
}) {
  const [editing, setEditing] = useState<Editing>(null);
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
      {english && (
        <Field label={t('My words')} hint={t('Your word wins over a ready set\'s word for the same English term.')}>
          {words.terms.length > 0 && (
            <ul data-own-terms>{words.terms.map((term) => (
              <WordRow key={term.en} left={term.en} right={term.many ? `${term.one}, ${term.many}` : term.one} note={previewForms(term)}
                onEdit={() => setEditing({ kind: 'term', was: term })} onDelete={() => onDropTerm(term.en)} />
            ))}</ul>
          )}
          {editing?.kind === 'term'
            ? <WordForm start={editing.was} onSave={(term) => { onTerm(term, editing.was?.en); setEditing(null); }} onCancel={() => setEditing(null)} />
            : <button type="button" className="btn sm self-start" data-add-word onClick={(e) => { e.currentTarget.blur(); setEditing({ kind: 'term' }); }}>+ {t('Add a word')}</button>}
        </Field>
      )}
      <Field label={t('Replace in the translation')} hint={t('A wrong word of the translation and the right one, in every case: вариантов becomes опционов.')}>
        {words.fixes.length > 0 && (
          <ul data-own-fixes>{words.fixes.map((fix, i) => (
            <WordRow key={i} left={fix.wrong} right={fix.right} note={fix.en ? t('only where the English has: {en}', { en: fix.en }) : t('everywhere')}
              onEdit={() => setEditing({ kind: 'fix', at: i })} onDelete={() => onDropFix(i)} />
          ))}</ul>
        )}
        {editing?.kind === 'fix'
          ? <FixForm start={editing.at !== undefined ? words.fixes[editing.at] : undefined} onSave={(fix) => { onFix(fix, editing.at); setEditing(null); }} onCancel={() => setEditing(null)} />
          : <button type="button" className="btn sm self-start" data-add-fix onClick={(e) => { e.currentTarget.blur(); setEditing({ kind: 'fix' }); }}>+ {t('Add a replacement')}</button>}
      </Field>
    </div>
  );
}

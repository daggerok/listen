/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import type { BookWords, Fix, SayRule, Term, WordSet } from '../app/words/model';
import { saySample } from '../app/words/say-words';
import { previewForms } from '../app/words/terms';
import { Field } from './Field';
import { FileButtons } from './FileButtons';
import { FixForm } from './FixForm';
import { SayForm } from './SayForm';
import { Toggle } from './Toggle';
import { WordForm } from './WordForm';
import { WordRow } from './WordRow';

// 📖 Words of the open book (design .claude/docs/repos/listen/terms-and-pronunciation.md section 5): ready sets of
// terms the translation keeps (options stay опционы, calls stay коллы), the listener's own terms and the fix list for
// wrong words of a kept translation, and how the Russian voice says them ("Say as", stress marks). A new spelling or fix
// shows at once; paragraphs translated with other English terms are counted and translated again only after Apply

// the shown name of a ready set (t() takes literals only, so the i18n scan sees every text)
const SET_NAMES: Record<string, () => string> = { 'finance-options': () => t('Finance: options') };

type Editing = { kind: 'term'; was?: Term } | { kind: 'fix'; at?: number } | { kind: 'say'; at?: number } | null;

export function WordsPanel({ sets, words, english, stale, onSet, onTerm, onDropTerm, onFix, onDropFix, onSay, onDropSay, accent, stressMarks, onStressMarks, onTry, onLoad, onApply }: {
  sets: WordSet[]; words: BookWords; english: boolean; stale: number; onSet: (id: string, on: boolean) => void;
  onTerm: (term: Term, was?: string) => void; onDropTerm: (en: string) => void; onFix: (fix: Fix, at?: number) => void; onDropFix: (at: number) => void;
  onSay: (rule: SayRule, at?: number) => void; onDropSay: (at: number) => void;
  accent: boolean; stressMarks: boolean; onStressMarks: (on: boolean) => void; onTry: ((text: string) => void) | null;
  onLoad: (loaded: BookWords) => void;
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
              <WordRow key={term.en} left={term.en} right={term.many ? `${term.one}, ${term.many}` : term.one} note={term.sayOne || term.sayMany ? `${previewForms(term)} · ${t('said as {words}', { words: saySample(term, false) })}` : previewForms(term)}
                onEdit={() => setEditing({ kind: 'term', was: term })} onDelete={() => onDropTerm(term.en)} />
            ))}</ul>
          )}
          {editing?.kind === 'term'
            ? <WordForm start={editing.was} accent={accent} onTry={onTry} onSave={(term) => { onTerm(term, editing.was?.en); setEditing(null); }} onCancel={() => setEditing(null)} />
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
      <Field label={t('Say as')} hint={t('How the Russian voice says a text, typed as the translation shows it: П/Л as прибыль и убыток. The page keeps the text as it is.')}>
        {words.say.length > 0 && (
          <ul data-own-say>{words.say.map((rule, i) => (
            <WordRow key={i} left={rule.text} right={rule.say} onEdit={() => setEditing({ kind: 'say', at: i })} onDelete={() => onDropSay(i)} />
          ))}</ul>
        )}
        {editing?.kind === 'say'
          ? <SayForm start={editing.at !== undefined ? words.say[editing.at] : undefined} onTry={onTry} onSave={(rule) => { onSay(rule, editing.at); setEditing(null); }} onCancel={() => setEditing(null)} />
          : <button type="button" className="btn sm self-start" data-add-say onClick={(e) => { e.currentTarget.blur(); setEditing({ kind: 'say' }); }}>+ {t('Add a rule')}</button>}
      </Field>
      <Field label={t('Stress')} hint={t('A capital letter marks the stress: коллЫ. Some voices obey a stress mark, others ignore it: switch on, press ▶ in a word and listen.')}>
        <Toggle label={t('Send stress marks to the voice')} checked={stressMarks} onChange={onStressMarks} />
      </Field>
      <Field label={t('File')} hint={t('The words of this book as a file, for another book or device. A loaded file is added to these words.')}>
        <FileButtons words={words} onLoad={onLoad} />
      </Field>
    </div>
  );
}

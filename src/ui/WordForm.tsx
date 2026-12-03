/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import type { Term } from '../app/words/model';
import { saySample } from '../app/words/say-words';
import { previewForms } from '../app/words/terms';
import { TryButton } from './TryButton';

// The form of one own term: English, Russian (one and many), the forms the app will use shown as they are typed, and
// "Say as" (one and many) with ▶ to hear the current Russian voice say it
export function WordForm({ start, accent, onTry, onSave, onCancel }: {
  start?: Term; accent: boolean; onTry: ((text: string) => void) | null; onSave: (term: Term) => void; onCancel: () => void;
}) {
  const [en, setEn] = useState(start?.en ?? '');
  const [one, setOne] = useState(start?.one ?? '');
  const [many, setMany] = useState(start?.many ?? '');
  const [sayOne, setSayOne] = useState(start?.sayOne ?? '');
  const [sayMany, setSayMany] = useState(start?.sayMany ?? '');
  const term: Term = { ...start, en: en.trim().toLowerCase(), one: one.trim() };
  delete term.many; delete term.sayOne; delete term.sayMany;
  if (many.trim()) term.many = many.trim();
  if (sayOne.trim()) term.sayOne = sayOne.trim();
  if (sayMany.trim()) term.sayMany = sayMany.trim();
  const ok = !!term.en && !!term.one;
  return (
    <form className="flex flex-col gap-3 rounded-2xl bg-sunk/60 p-3" data-word-form onSubmit={(e) => { e.preventDefault(); if (ok) onSave(term); }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs text-dim">{t('English')}<input className="inp" value={en} onChange={(e) => setEn(e.target.value)} placeholder="call" lang="en" /></label>
        <label className="flex flex-col gap-1 text-xs text-dim">{t('Russian, one')}<input className="inp" value={one} onChange={(e) => setOne(e.target.value)} placeholder="колл" lang="ru" /></label>
        <label className="flex flex-col gap-1 text-xs text-dim">{t('Russian, many (if unusual)')}<input className="inp" value={many} onChange={(e) => setMany(e.target.value)} placeholder="коллы" lang="ru" /></label>
      </div>
      <p className="text-xs text-dim">{ok ? previewForms(term) : t('Mark the stress with a capital letter: коллЫ')}</p>
      <div className="flex items-end gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-dim">{t('Say as, one (optional)')}<input className="inp" value={sayOne} onChange={(e) => setSayOne(e.target.value)} placeholder="кол" lang="ru" /></label>
          <label className="flex flex-col gap-1 text-xs text-dim">{t('Say as, many (optional)')}<input className="inp" value={sayMany} onChange={(e) => setSayMany(e.target.value)} placeholder="колЫ" lang="ru" /></label>
        </div>
        <TryButton text={ok ? saySample(term, accent) : ''} onTry={onTry} />
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn sm primary" disabled={!ok}>{t('Save')}</button>
        <button type="button" className="btn sm" onClick={onCancel}>{t('Cancel')}</button>
      </div>
    </form>
  );
}

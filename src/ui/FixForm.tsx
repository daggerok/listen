/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import type { Fix } from '../app/words/model';

// The form of one fix of the translation: the wrong Russian word, the right one, and the English term of the
// paragraph it is tied to (empty: everywhere)
export function FixForm({ start, onSave, onCancel }: { start?: Fix; onSave: (fix: Fix) => void; onCancel: () => void }) {
  const [wrong, setWrong] = useState(start?.wrong ?? '');
  const [right, setRight] = useState(start?.right ?? '');
  const [en, setEn] = useState(start?.en ?? '');
  const ok = !!wrong.trim() && !!right.trim();
  const fix: Fix = { wrong: wrong.trim(), right: right.trim(), ...(en.trim() ? { en: en.trim().toLowerCase() } : {}) };
  return (
    <form className="flex flex-col gap-3 rounded-2xl bg-sunk/60 p-3" data-fix-form onSubmit={(e) => { e.preventDefault(); if (ok) onSave(fix); }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs text-dim">{t('Wrong word')}<input className="inp" value={wrong} onChange={(e) => setWrong(e.target.value)} placeholder="вариант" lang="ru" /></label>
        <label className="flex flex-col gap-1 text-xs text-dim">{t('Right word')}<input className="inp" value={right} onChange={(e) => setRight(e.target.value)} placeholder="опцион" lang="ru" /></label>
        <label className="flex flex-col gap-1 text-xs text-dim">{t('Only where the English has')}<input className="inp" value={en} onChange={(e) => setEn(e.target.value)} placeholder="option" lang="en" /></label>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn sm primary" disabled={!ok}>{t('Save')}</button>
        <button type="button" className="btn sm" onClick={onCancel}>{t('Cancel')}</button>
      </div>
    </form>
  );
}

/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';
import type { SayRule } from '../app/words/model';
import { TryButton } from './TryButton';

// The form of one "Say as" rule: a text of the Russian line and what the voice says instead ("P/L" -> "прибыль и убыток")
export function SayForm({ start, onTry, onSave, onCancel }: {
  start?: SayRule; onTry: ((text: string) => void) | null; onSave: (rule: SayRule) => void; onCancel: () => void;
}) {
  const [text, setText] = useState(start?.text ?? '');
  const [say, setSay] = useState(start?.say ?? '');
  const ok = !!text.trim() && !!say.trim();
  return (
    <form className="flex flex-col gap-3 rounded-2xl bg-sunk/60 p-3" data-say-form onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ text: text.trim(), say: say.trim() }); }}>
      <div className="flex items-end gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-dim">{t('Text')}<input className="inp" value={text} onChange={(e) => setText(e.target.value)} placeholder="P/L" /></label>
          <label className="flex flex-col gap-1 text-xs text-dim">{t('Say as')}<input className="inp" value={say} onChange={(e) => setSay(e.target.value)} placeholder="прибыль и убыток" lang="ru" /></label>
        </div>
        <TryButton text={say} onTry={onTry} />
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn sm primary" disabled={!ok}>{t('Save')}</button>
        <button type="button" className="btn sm" onClick={onCancel}>{t('Cancel')}</button>
      </div>
    </form>
  );
}

/// <reference lib="esnext" />
import { useState } from 'react';
import { t } from '../app/i18n';

// Delete a text of the library: the bin asks in place (Delete, Cancel), no browser dialog
export function DeleteAsk({ title, onDelete }: { title: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="tb" title={t('Delete {title}', { title })} aria-label={t('Delete {title}', { title })}
        onClick={(e) => { e.currentTarget.blur(); setAsking(true); }}>🗑️</button>
    );
  }
  return (
    <span className="flex shrink-0 items-center gap-1.5" role="group" aria-label={t('Delete {title}?', { title })}>
      <button type="button" className="btn sm danger" onClick={() => { setAsking(false); onDelete(); }}>{t('Delete')}</button>
      <button type="button" className="btn sm" onClick={() => setAsking(false)}>{t('Cancel')}</button>
    </span>
  );
}

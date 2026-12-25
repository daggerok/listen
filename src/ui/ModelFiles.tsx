/// <reference lib="esnext" />
import { useEffect, useState } from 'react';
import { t } from '../app/i18n';
import { modelsSize, removeModels } from '../engine/client';
import { DeleteAsk } from './DeleteAsk';
import { sizeText } from './messages';

// The downloaded translation models, the biggest thing the app keeps: their size and a delete, under the library
export function ModelFiles({ onRemoved }: { onRemoved: () => void }) {
  const [size, setSize] = useState(0);
  useEffect(() => {
    let live = true;
    void modelsSize().then((n) => { if (live) setSize(n); });
    return () => { live = false; };
  }, []);
  if (!size) return null;
  return (
    <div className="flex items-center gap-2 px-1 text-xs text-dim" data-models>
      <span>{t('Translation models: {size}', { size: sizeText(size) })}</span>
      <DeleteAsk title={t('translation models')} onDelete={() => { void removeModels().then(() => { setSize(0); onRemoved(); }); }} />
    </div>
  );
}

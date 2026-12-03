/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { modelBytes, type Pair } from '../engine/models';
import type { ModelProgress } from '../engine/protocol';
import { Meter } from './Meter';
import { sizeText } from './messages';

// What the translation needs before it can start, shown under the toolbar so it is in sight wherever the page is
// scrolled and whichever switch was used (🌐 in the toolbar or under the title): the question before the one-time
// model download (R11: "download model" is a visible step), then the progress of the download
export function TranslateNotice({ pair, asking, model, onDownload, onCancel }: {
  pair: Pair; asking: boolean; model: ModelProgress | null; onDownload: () => void; onCancel: () => void;
}) {
  if (!asking && !model) return null;
  const target = pair === 'en-ru' ? t('Russian translation') : t('English translation');
  const part = model ? model.loaded / Math.max(1, model.total) : 0;
  return (
    <div className="px-1 pb-3 pt-1">
      {asking && (
        <div className="flex flex-col gap-3 rounded-3xl border border-accent/25 bg-accent-soft p-4 text-sm leading-relaxed shadow-float sm:flex-row sm:items-center sm:p-5" role="group" aria-label={target} data-translate-ask>
          <p className="min-w-0 flex-1"><span className="font-bold">🌐 {target}.</span> {t('The translation is made on this device by Opus-MT, nothing is sent anywhere. It needs a model of {size}, downloaded once and kept in this browser.', { size: sizeText(modelBytes(pair)) })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn primary flex-1 sm:flex-none" onClick={onDownload}>{t('Download and translate')}</button>
            <button type="button" className="btn flex-1 sm:flex-none" onClick={onCancel}>{t('Cancel')}</button>
          </div>
        </div>
      )}
      {!asking && model && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-sm shadow-float" role="status" data-model-progress>
          <span>{t('Downloading the translation model: {p}% of {size}', { p: Math.floor(part * 100), size: sizeText(model.total) })}</span>
          <Meter value={part} />
        </div>
      )}
    </div>
  );
}

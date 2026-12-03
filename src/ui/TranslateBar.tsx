/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { percent } from '../app/library';
import type { JobState } from '../app/translation';
import { modelBytes, type Pair } from '../engine/models';
import type { ModelProgress } from '../engine/protocol';
import { Segmented } from './Segmented';
import { sizeText } from './messages';

// Original or machine translation of the open text (plan section 6): the choice, the one-time model download (asked
// first, R11 "download model" is a visible step), its progress, and while the translation is read: how far it got and
// that it is a machine translation by Opus-MT
export function TranslateBar({ pair, translated, asking, model, job, onChoose, onDownload, onCancel }: {
  pair: Pair; translated: boolean; asking: boolean; model: ModelProgress | null; job: JobState | null;
  onChoose: (translated: boolean) => void; onDownload: () => void; onCancel: () => void;
}) {
  const target = pair === 'en-ru' ? t('Russian translation') : t('English translation');
  const done = job && job.all ? job.done / job.all : 0;
  return (
    <div className="flex flex-col gap-2" data-translate={translated ? 'on' : 'off'}>
      <div className="flex">
        <Segmented label={t('Text to read')} value={translated || asking ? 'tr' : 'orig'}
          options={[{ value: 'orig', text: t('Original') }, { value: 'tr', text: `🌐 ${target}` }]}
          onChange={(v) => onChoose(v === 'tr')} />
      </div>
      {asking && (
        <div className="flex flex-col gap-2 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-950 dark:bg-indigo-500/10 dark:text-indigo-100" role="group" aria-label={target} data-translate-ask>
          <p>{t('The translation is made on this device by Opus-MT, nothing is sent anywhere. It needs a model of {size}, downloaded once and kept in this browser.', { size: sizeText(modelBytes(pair)) })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn sm primary" onClick={onDownload}>{t('Download and translate')}</button>
            <button type="button" className="btn sm" onClick={onCancel}>{t('Cancel')}</button>
          </div>
        </div>
      )}
      {translated && model && (
        <div className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300" role="status" data-model-progress>
          <span>{t('Downloading the translation model: {p}% of {size}', { p: Math.floor((model.loaded / Math.max(1, model.total)) * 100), size: sizeText(model.total) })}</span>
          <span className="block h-1 overflow-hidden rounded bg-slate-200 dark:bg-slate-700" aria-hidden="true">
            <span className="block h-full bg-indigo-500" style={{ width: `${(model.loaded / Math.max(1, model.total)) * 100}%` }} />
          </span>
        </div>
      )}
      {translated && !model && job && (
        <p className="text-xs text-slate-500 dark:text-slate-400" data-translate-status>
          {job.error ? t('The translation stopped: {error}. Press ▶ to try again.', { error: job.error })
            : job.done >= job.all ? t('Translated: all of it.') : t('Translated: {p}%, the rest follows the reading.', { p: percent(done) })}
          {' '}{t('Machine translation by Opus-MT (Helsinki-NLP, CC BY 4.0), it can be wrong.')}
        </p>
      )}
    </div>
  );
}

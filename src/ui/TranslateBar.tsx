/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { percent } from '../app/library';
import type { JobState } from '../app/translation';
import type { Pair } from '../engine/models';
import { Segmented } from './Segmented';

// Original or machine translation of the open text (plan section 6), under the title: the choice, and while the
// translation is read how far it got and that it is a machine translation by Opus-MT. The same choice is the 🌐
// button of the toolbar (TranslateButton); the question before the download and its progress are TranslateNotice
export function TranslateBar({ pair, translated, asking, downloading, job, onChoose }: {
  pair: Pair; translated: boolean; asking: boolean; downloading: boolean; job: JobState | null; onChoose: (translated: boolean) => void;
}) {
  const target = pair === 'en-ru' ? t('Russian translation') : t('English translation');
  const done = job && job.all ? job.done / job.all : 0;
  return (
    <div className="flex min-w-0 flex-col gap-2" data-translate={translated ? 'on' : 'off'}>
      <div className="flex">
        <Segmented label={t('Text to read')} value={translated || asking ? 'tr' : 'orig'}
          options={[{ value: 'orig', text: t('Original') }, { value: 'tr', text: `🌐 ${target}` }]}
          onChange={(v) => onChoose(v === 'tr')} />
      </div>
      {translated && !downloading && job && (
        <p className="text-xs leading-relaxed text-dim" data-translate-status>
          {job.error ? t('The translation stopped: {error}. Press ▶ to try again.', { error: job.error })
            : job.done >= job.all ? t('Translated: all of it.') : t('Translated: {p}%, the rest follows the reading.', { p: percent(done) })}
          {' '}{t('Machine translation by Opus-MT (Helsinki-NLP, CC BY 4.0), it can be wrong.')}
        </p>
      )}
    </div>
  );
}

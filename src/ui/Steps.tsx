/// <reference lib="esnext" />
import { t } from '../app/i18n';
import type { StepId, StepState } from '../app/steps';

// The visible steps of the open document (plan addendum A): numbered dots that turn green by themselves
const name = (id: StepId) => ({ open: t('Open'), text: t('Text'), listen: t('Listen') })[id];

export function Steps({ steps }: { steps: StepState[] }) {
  return (
    <ol className="flex items-center gap-2 text-xs sm:text-sm" aria-label={t('Steps')}>
      {steps.map((s, i) => (
        <li key={s.id} className="flex items-center gap-2" data-step={s.id} data-status={s.status}>
          {i > 0 && <span className="h-px w-4 bg-slate-300 sm:w-8 dark:bg-slate-600" aria-hidden="true" />}
          <span className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${s.status === 'done' ? 'bg-green-600 text-white' : s.status === 'running' ? 'bg-indigo-600 text-white' : s.status === 'error' ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>
            {s.status === 'done' ? '✓' : s.status === 'error' ? '!' : i + 1}
          </span>
          <span className="font-medium">{name(s.id)}{s.status === 'running' && s.progress !== undefined ? ` ${Math.round(s.progress * 100)}%` : ''}</span>
        </li>
      ))}
    </ol>
  );
}

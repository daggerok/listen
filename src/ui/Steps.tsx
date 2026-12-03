/// <reference lib="esnext" />
import { t } from '../app/i18n';
import type { StepId, StepState } from '../app/steps';

// The visible steps of the open document (plan addendum A): numbered dots that turn green by themselves
const name = (id: StepId) => ({ open: t('Open'), text: t('Text'), listen: t('Listen') })[id];

export function Steps({ steps }: { steps: StepState[] }) {
  return (
    <ol className="flex items-center gap-2 text-xs text-dim" aria-label={t('Steps')}>
      {steps.map((s, i) => (
        <li key={s.id} className="flex items-center gap-2" data-step={s.id} data-status={s.status}>
          {i > 0 && <span className="h-px w-4 bg-line sm:w-8" aria-hidden="true" />}
          <span className={`flex size-5 items-center justify-center rounded-full text-[11px] font-bold ${s.status === 'done' ? 'bg-good text-white' : s.status === 'running' ? 'bg-accent text-on-accent' : s.status === 'error' ? 'bg-bad text-white' : 'bg-sunk text-dim'}`}>
            {s.status === 'done' ? '✓' : s.status === 'error' ? '!' : i + 1}
          </span>
          <span className={`font-semibold ${s.status === 'running' ? 'text-ink' : ''}`}>{name(s.id)}{s.status === 'running' && s.progress !== undefined ? ` ${Math.round(s.progress * 100)}%` : ''}</span>
        </li>
      ))}
    </ol>
  );
}

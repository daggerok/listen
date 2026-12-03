/// <reference lib="esnext" />
// The text size slider "A --o-- A" (the same control as youtube and fundamentals): small A, range, big A.
// Used in the reader head and in Settings; the rule (steps, range, junk) is clampTextSize in app/settings
import { t } from '../app/i18n';
import { clampTextSize, TEXT_SIZE } from '../app/settings';

export function TextSize({ value, onChange, wide }: { value: number; onChange: (v: number) => void; wide?: boolean }) {
  const label = t('Text size: {n}%', { n: value });
  return (
    <span className="inline-flex shrink-0 items-center gap-2 text-slate-500 dark:text-slate-400" title={label}>
      <span aria-hidden="true" className="font-sans text-[11px]">A</span>
      <input type="range" className={`scale-slider ${wide ? 'w-full' : 'w-20'}`} aria-label={label}
        min={TEXT_SIZE.min} max={TEXT_SIZE.max} step={TEXT_SIZE.step} value={value}
        onChange={(e) => onChange(clampTextSize(Number(e.target.value)))}
        onPointerUp={(e) => e.currentTarget.blur()} />
      <span aria-hidden="true" className="font-sans text-base font-bold">A</span>
    </span>
  );
}

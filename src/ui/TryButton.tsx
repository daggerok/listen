/// <reference lib="esnext" />
import { t } from '../app/i18n';

// ▶ beside a "Say as" field: says the text once with the current Russian voice; hidden when the browser has no speech
export function TryButton({ text, onTry }: { text: string; onTry: ((text: string) => void) | null }) {
  if (!onTry) return null;
  const label = t('Listen to it');
  return (
    <button type="button" className="btn sm w-11 shrink-0 self-end !px-0" title={label} aria-label={label} disabled={!text.trim()} data-try
      onClick={(e) => { e.currentTarget.blur(); onTry(text); }}>▶</button>
  );
}

/// <reference lib="esnext" />
// A thin bar filled as far as `value` (0..1): how much of a text is read, of a model is downloaded. With a label it
// is a progressbar for screen readers, without one it is decoration next to a number that says the same
export function Meter({ value, label, className }: { value: number; label?: string; className?: string }) {
  const p = Math.min(1, Math.max(0, value)) * 100;
  const a11y = label ? { role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(p) } : { 'aria-hidden': true };
  return (
    <span {...a11y} className={`block h-1.5 overflow-hidden rounded-full bg-sunk ${className ?? ''}`}>
      <span className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${p.toFixed(2)}%` }} />
    </span>
  );
}

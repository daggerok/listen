/// <reference lib="esnext" />
// An on and off switch with its label; hideLabel keeps the label for screen readers and the tooltip only (a list of
// switches whose row already says what they are, like the Contents panel)
export function Toggle({ label, checked, onChange, hideLabel }: { label: string; checked: boolean; onChange: (v: boolean) => void; hideLabel?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm" title={hideLabel ? label : undefined}>
      <span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-line transition-colors peer-checked:bg-accent peer-keys-focus:outline-2 peer-keys-focus:outline-offset-2 peer-keys-focus:outline-accent" />
        <span className="absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

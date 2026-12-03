/// <reference lib="esnext" />
// An on and off switch with its label; hideLabel keeps the label for screen readers and the tooltip only (a list of
// switches whose row already says what they are, like the Contents panel)
export function Toggle({ label, checked, onChange, hideLabel }: { label: string; checked: boolean; onChange: (v: boolean) => void; hideLabel?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-sm" title={hideLabel ? label : undefined}>
      <span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 dark:bg-slate-600" />
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

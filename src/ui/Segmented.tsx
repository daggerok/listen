/// <reference lib="esnext" />
// A choice of one: a track with a raised thumb on the chosen option (react conventions, accounts Pills TRACK)
export function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; text: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-700/70">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-9 min-w-11 rounded-md px-2.5 text-sm font-medium transition-colors ${o.value === value ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}>
          {o.text}
        </button>
      ))}
    </div>
  );
}

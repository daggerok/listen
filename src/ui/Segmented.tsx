/// <reference lib="esnext" />
// A choice of one: a track with a raised thumb on the chosen option (react conventions, accounts Pills TRACK)
export function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; text: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl bg-sunk p-1">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-11 min-w-11 flex-auto rounded-xl px-3 text-sm font-semibold transition-colors ${o.value === value ? 'bg-card text-ink shadow-sm' : 'text-dim hover:text-ink'}`}>
          {o.text}
        </button>
      ))}
    </div>
  );
}

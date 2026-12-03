/// <reference lib="esnext" />
import * as React from 'react';

// One labelled row of the settings panel
export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold uppercase tracking-widest text-dim">{label}</span>
      {children}
      {hint && <span className="text-xs leading-relaxed text-dim">{hint}</span>}
    </div>
  );
}

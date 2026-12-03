/// <reference lib="esnext" />
import * as React from 'react';

// A message of the page in a soft box: warn (amber: something to know or to do) or bad (red: something failed).
// alert: read out at once by a screen reader. data-* marks pass through to the box
export function Notice({ tone, alert, children, ...marks }: { tone: 'warn' | 'bad'; alert?: boolean; children: React.ReactNode; [mark: `data-${string}`]: boolean }) {
  return (
    <p role={alert ? 'alert' : undefined} {...marks}
      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${tone === 'bad' ? 'bg-bad-soft text-bad-ink' : 'bg-warn-soft text-warn-ink'}`}>
      {children}
    </p>
  );
}

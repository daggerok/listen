/// <reference lib="esnext" />
import { useState } from 'react';

// open or closed per panel and per browser (pattern slide-down-panels); written only when the user toggles
function readPanel(key: string): boolean | null {
  try { const v = localStorage.getItem(key); return v === null ? null : v === 'open'; } catch { return null; }
}

export function usePanel(name: string, byDefault: () => boolean) {
  const key = `listen-panel-${name}`;
  const [open, setOpen] = useState(() => readPanel(key) ?? byDefault());
  const set = (next: boolean) => { try { localStorage.setItem(key, next ? 'open' : 'closed'); } catch { /* private window */ } setOpen(next); };
  return { open, toggle: () => set(!open), show: () => set(true), hide: () => set(false) };
}

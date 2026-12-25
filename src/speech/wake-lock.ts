/// <reference lib="esnext" />
// Keeps the screen on while a system voice reads (plan section 5.1): system voices stop when a phone locks.
// Released on pause; the browser drops it when the page is hidden, so it is asked for again on return
type Sentinel = { release(): Promise<void> };
type WakeLockApi = { request(type: 'screen'): Promise<Sentinel> };

let held: Sentinel | null = null;
let wanted = false;

const api = (): WakeLockApi | undefined => (globalThis.navigator as unknown as { wakeLock?: WakeLockApi } | undefined)?.wakeLock;

async function take(): Promise<void> {
  const w = api();
  if (!w || held || !wanted || document.visibilityState !== 'visible') return;
  let got: Sentinel;
  try { got = await w.request('screen'); } catch { return; }
  // a pause (or a second request) may have come while the browser was deciding
  if (!wanted || held) { void got.release().catch(() => undefined); return; }
  held = got;
}

let listening = false;

export function keepAwake(on: boolean): void {
  wanted = on;
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    document.addEventListener('visibilitychange', () => { held = null; void take(); });
  }
  if (on) void take();
  else if (held) { const h = held; held = null; void h.release().catch(() => undefined); }
}

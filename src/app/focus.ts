/// <reference lib="esnext" />
// The focus ring shows only while the keys walk the page (the rule of accounts app/focus.ts; react conventions "no
// leftover after a click"): Tab, or an arrow that steps along radios, tabs or options, turns it on; a press of a
// mouse, a pen or a finger turns it off. Everything else (Esc, Enter, Space, typing) keeps what was, so a panel
// opened by a click and closed with Esc gives the focus back to its button without a ring. trackKeys marks
// <html data-keys> and index.css draws the rings only under it
export const KEYS_ATTR = 'data-keys';
const STEP_ROLES = ['tab', 'menuitem', 'option', 'radio'];
const STEP_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
export type Press = { pointer: true } | { key: string; role: string | null };

export function keysAfter(was: boolean, press: Press): boolean {
  if ('pointer' in press) return false;
  if (press.key === 'Tab') return true;
  if (STEP_KEYS.indexOf(press.key) >= 0 && press.role !== null && STEP_ROLES.indexOf(press.role) >= 0) return true;
  return was;
}

/** watch the presses on the page and keep <html data-keys> in step (keysAfter); returns what stops the watch */
export function trackKeys(doc: Document): () => void {
  let on = doc.documentElement.hasAttribute(KEYS_ATTR);
  const set = (next: boolean): void => { if (next !== on) { on = next; doc.documentElement.toggleAttribute(KEYS_ATTR, on); } };
  const down = (): void => set(keysAfter(on, { pointer: true }));
  const key = (e: KeyboardEvent): void => set(keysAfter(on, { key: e.key, role: e.target instanceof Element ? e.target.getAttribute('role') : null }));
  doc.addEventListener('pointerdown', down, true);
  doc.addEventListener('keydown', key, true);
  return () => { doc.removeEventListener('pointerdown', down, true); doc.removeEventListener('keydown', key, true); };
}

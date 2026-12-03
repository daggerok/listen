/// <reference lib="esnext" />
// The last document and where reading stopped, kept in this browser (PR 1; PR 2 moves documents to IndexedDB).
// The document is written once when opened, the position on every sentence: two keys, so a position write is small
import type { Extracted } from '../doc/model';
import type { Pos } from './reading';

export const LAST_DOC_KEY = 'listen-last';
export const LAST_POS_KEY = 'listen-last-pos';

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** false when the browser refused (a book over the storage quota): it then stays for this visit only */
export function saveDoc(storage: KV | undefined, doc: Extracted): boolean {
  try {
    storage?.removeItem(LAST_POS_KEY);
    storage?.setItem(LAST_DOC_KEY, JSON.stringify(doc));
    return true;
  } catch {
    try { storage?.removeItem(LAST_DOC_KEY); } catch { /* nothing kept */ }
    return false;
  }
}

export function loadDoc(storage: KV | undefined): Extracted | null {
  try {
    const d = JSON.parse(storage?.getItem(LAST_DOC_KEY) ?? 'null') as Extracted | null;
    return d && Array.isArray(d.blocks) && Array.isArray(d.chapters) && typeof d.title === 'string' ? d : null;
  } catch {
    return null;
  }
}

export function savePos(storage: KV | undefined, pos: Pos): void {
  try { storage?.setItem(LAST_POS_KEY, JSON.stringify(pos)); } catch { /* this visit only */ }
}

export function loadPos(storage: KV | undefined, blocks: number): Pos | null {
  try {
    const p = JSON.parse(storage?.getItem(LAST_POS_KEY) ?? 'null') as Pos | null;
    return p && Number.isInteger(p.block) && Number.isInteger(p.sent) && p.block >= 0 && p.block < blocks && p.sent >= 0 ? p : null;
  } catch {
    return null;
  }
}

export function forget(storage: KV | undefined): void {
  try { storage?.removeItem(LAST_DOC_KEY); storage?.removeItem(LAST_POS_KEY); } catch { /* nothing kept */ }
}

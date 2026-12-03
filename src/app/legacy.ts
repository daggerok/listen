/// <reference lib="esnext" />
// The one document PR 1 kept in localStorage (listen-last, listen-last-pos) moves into the library once. The keys are
// dropped only after the library stored it (a failed write keeps them for the next visit); a broken value is dropped
import type { Extracted } from '../doc/model';
import { validPos } from './library';
import type { Pos } from './reading';

export const LEGACY_DOC_KEY = 'listen-last';
export const LEGACY_POS_KEY = 'listen-last-pos';

type KV = Pick<Storage, 'getItem' | 'removeItem'>;

/** The PR 1 document and its place, or null when there is none or it is broken */
export function readLegacy(storage: KV | undefined): { doc: Extracted; pos: Pos | null } | null {
  try {
    const d = JSON.parse(storage?.getItem(LEGACY_DOC_KEY) ?? 'null') as Extracted | null;
    if (!d || !Array.isArray(d.blocks) || !Array.isArray(d.chapters) || typeof d.title !== 'string') return null;
    let pos: Pos | null = null;
    try { pos = validPos(JSON.parse(storage?.getItem(LEGACY_POS_KEY) ?? 'null') as Pos | null, d.blocks.length); } catch { pos = null; }
    return { doc: d, pos };
  } catch {
    return null;
  }
}

export function dropLegacy(storage: KV | undefined): void {
  try { storage?.removeItem(LEGACY_DOC_KEY); storage?.removeItem(LEGACY_POS_KEY); } catch { /* nothing kept */ }
}

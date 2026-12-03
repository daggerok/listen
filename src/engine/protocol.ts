/// <reference lib="esnext" />
// Messages between the page and the translation worker
import type { Pair } from './models';

export type WorkerIn = { id: number; pair: Pair; texts: string[] };
export type ModelProgress = { pair: Pair; loaded: number; total: number };
export type WorkerOut = { id: number; texts: string[] } | { id: number; error: string } | { progress: ModelProgress };

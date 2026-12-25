/// <reference lib="esnext" />
// The page side of the translation worker: one worker, started on the first translation, as a TranslatePort. The
// worker file is built by scripts/engine.ts into engine/ next to the page (never bundled by Parcel)
import { createStore } from '../shared/store';
import type { TranslatePort } from '../app/translation';
import { MODEL_CACHE, MODELS, type Pair } from './models';
import type { ModelProgress, WorkerIn, WorkerOut } from './protocol';

/** Download progress of the model being loaded, null when none is loading */
export const modelProgress = createStore<ModelProgress | null>(null);

let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, { ok: (t: string[]) => void; fail: (e: Error) => void }>();

function engine(): Worker {
  if (worker) return worker;
  const url = new URL('engine/translate-worker.js', document.baseURI).toString();
  const w = new Worker(url, { type: 'module' });
  w.onmessage = (e: MessageEvent<WorkerOut>) => {
    const m = e.data;
    if ('progress' in m) { modelProgress.set(m.progress.loaded >= m.progress.total ? null : m.progress); return; }
    const p = waiting.get(m.id);
    waiting.delete(m.id);
    modelProgress.set(null);
    if ('error' in m) p?.fail(new Error(m.error)); else p?.ok(m.texts);
  };
  w.onerror = (e) => {
    e.preventDefault();
    const all = Array.from(waiting.values());
    waiting.clear();
    modelProgress.set(null);
    worker = null;
    w.terminate();
    all.forEach((p) => p.fail(new Error(e.message || 'engine')));
  };
  worker = w;
  return w;
}

export const workerTranslator: TranslatePort = {
  translate(pair, texts) {
    return new Promise((ok, fail) => {
      seq += 1;
      waiting.set(seq, { ok, fail });
      const msg: WorkerIn = { id: seq, pair, texts };
      try { engine().postMessage(msg); } catch (e) { waiting.delete(seq); fail(e instanceof Error ? e : new Error(String(e))); }
    });
  },
};

// the files a cut download lacks: the big ones, which come last
const NEEDED = ['tokenizer.json', 'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx'];

async function cachedUrls(): Promise<string[]> {
  try {
    const cache = await globalThis.caches?.open(MODEL_CACHE);
    return cache ? (await cache.keys()).map((r) => r.url) : [];
  } catch {
    return [];
  }
}

const has = (urls: string[], pair: Pair, path: string): boolean => urls.some((u) => u.endsWith(`${MODELS[pair].repo}/${path}`));

/** True when this browser already keeps the whole model of a direction (then no download question is asked) */
export async function modelKept(pair: Pair): Promise<boolean> {
  const urls = await cachedUrls();
  return NEEDED.every((path) => has(urls, pair, path));
}

/** Bytes the kept model files take, of whole and cut downloads */
export async function modelsSize(): Promise<number> {
  const urls = await cachedUrls();
  return (Object.keys(MODELS) as Pair[]).reduce((n, pair) => n + MODELS[pair].files.reduce((m, f) => m + (has(urls, pair, f.path) ? f.size : 0), 0), 0);
}

/** Frees the space: the next translation asks and downloads again. Only the app's own cache */
export async function removeModels(): Promise<void> {
  try { await globalThis.caches?.delete(MODEL_CACHE); } catch { /* the files stay */ }
}

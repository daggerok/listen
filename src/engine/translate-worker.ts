/// <reference lib="esnext" />
/// <reference lib="webworker" />
// The translation engine (plan section 6): Opus-MT through transformers.js on the WASM runtime, in a worker so the
// page stays smooth. Built by scripts/engine.ts with Bun.build into dist/engine/ (Parcel breaks prebuilt WASM, sibling
// lesson), next to the runtime's own .wasm and .mjs; models come from dist/models/, the browser keeps them in the
// MODEL_CACHE cache. Messages: in { id, pair, texts }, out { id, texts } or { id, error }, and { progress } while a
// model loads. One request at a time, in order
import { env, pipeline } from '@huggingface/transformers';
import { MODEL_CACHE, MODELS, modelBytes, type Pair } from './models';
import type { WorkerIn, WorkerOut } from './protocol';

const here = new URL('./', self.location.href).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = new URL('../models/', here).href;
// transformers.js 3.8 ignores cacheKey and would keep the files in a shared 'transformers-cache': the app's own
// prefixed cache goes in as the custom cache instead (one origin for every app)
env.useBrowserCache = false;
env.useCustomCache = true;
const wasm = env.backends.onnx.wasm;
if (wasm) { wasm.wasmPaths = here; wasm.numThreads = 1; }

type Translate = (texts: string[]) => Promise<Array<{ translation_text: string }>>;
const loaded = new Map<Pair, Promise<Translate>>();
const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);

function load(pair: Pair): Promise<Translate> {
  const hit = loaded.get(pair);
  if (hit) return hit;
  const got = new Map<string, number>();
  const all = modelBytes(pair);
  const p = caches.open(MODEL_CACHE).then((cache) => { env.customCache = cache; }, () => { env.useCustomCache = false; }).then(() => pipeline('translation', MODELS[pair].repo, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (e: { status: string; file?: string; loaded?: number }) => {
      if (e.status !== 'progress' || !e.file) return;
      got.set(e.file, e.loaded ?? 0);
      let sum = 0;
      got.forEach((n) => { sum += n; });
      post({ progress: { pair, loaded: Math.min(sum, all), total: all } });
    },
  })).then((t) => {
    // a phone keeps one model at a time (plan section 5.4): the other direction is dropped
    loaded.forEach((other, k) => { if (k !== pair) { loaded.delete(k); void other.then((o) => (o as unknown as { dispose?: () => Promise<void> }).dispose?.()).catch(() => undefined); } });
    return t as unknown as Translate;
  });
  loaded.set(pair, p);
  p.catch(() => loaded.delete(pair));
  return p;
}

let chain: Promise<void> = Promise.resolve();
self.onmessage = (e: MessageEvent<WorkerIn>) => {
  const { id, pair, texts } = e.data;
  chain = chain.then(async () => {
    try {
      const translate = await load(pair);
      // one sentence per call: in a batch the shorter ones are padded and come back with stray dots ("Глава первая.....")
      const out: string[] = [];
      for (const text of texts) out.push(text.trim() ? (await translate([text]))[0]?.translation_text ?? '' : '');
      post({ id, texts: out });
    } catch (err) {
      post({ id, error: err instanceof Error ? err.message : String(err) });
    }
  });
};

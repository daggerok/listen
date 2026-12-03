/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Builds the translation worker (src/engine/translate-worker.ts) with Bun.build into dist/engine/, copies the ONNX
// runtime files the bundle loads (.mjs and .wasm, never bundled: Parcel breaks them) next to it, and copies the models
// of models/ (scripts/fetch-models.ts) into dist/models/ when they are there. Runs before serve and after build
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(__dirname, '..');
const out = join(root, 'dist', 'engine');

async function main() {
  mkdirSync(out, { recursive: true });
  const built = await Bun.build({
    entrypoints: [join(root, 'src', 'engine', 'translate-worker.ts')],
    outdir: out,
    target: 'browser',
    format: 'esm',
    minify: true,
    naming: '[name].js',
  });
  if (!built.success) { built.logs.forEach((l) => console.error(l)); throw new Error('engine: build failed'); }
  const code = readFileSync(join(out, 'translate-worker.js'), 'utf8');

  // the runtime files named in the bundle, from the onnxruntime-web that transformers.js resolves
  const transformers = dirname(Bun.resolveSync('@huggingface/transformers', root));
  let dist = dirname(Bun.resolveSync('onnxruntime-web', transformers));
  while (!existsSync(join(dist, 'package.json'))) dist = dirname(dist);
  dist = join(dist, 'dist');
  const names = new Set(Array.from(code.matchAll(/ort-wasm[\w.-]*?\.(?:mjs|wasm)/g), (m) => m[0]));
  const have = new Set(readdirSync(dist));
  // the .mjs loader of a variant also needs its .wasm
  Array.from(names).forEach((n) => { if (n.endsWith('.mjs')) names.add(n.replace(/\.mjs$/, '.wasm')); });
  const copied: string[] = [];
  names.forEach((n) => { if (have.has(n)) { cpSync(join(dist, n), join(out, n)); copied.push(n); } });
  if (!copied.some((n) => n.endsWith('.wasm'))) throw new Error(`engine: no ONNX runtime .wasm found for ${Array.from(names).join(', ') || 'the bundle'}`);
  console.log(`dist/engine/translate-worker.js, runtime: ${copied.sort().join(', ')}`);

  const models = join(root, 'models');
  if (existsSync(models)) { cpSync(models, join(root, 'dist', 'models'), { recursive: true }); console.log('dist/models/ copied'); }
  else console.log('models/ missing: run bun scripts/fetch-models.ts to translate locally');
}

main().catch((err: unknown) => { console.error(err); process.exitCode = 1; });

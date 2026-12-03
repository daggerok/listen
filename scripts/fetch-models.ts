/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Downloads the translation models of src/engine/models.ts into models/ (gitignored) from their pinned commits and
// checks every file by sha256; a file already there with the right hash is kept. CI runs it before the Pages build,
// scripts/engine.ts copies models/ into dist/models/. Works from any folder
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MODELS } from '../src/engine/models';

const root = join(__dirname, '..', 'models');
const sha = (buf: Uint8Array) => createHash('sha256').update(buf).digest('hex');

async function main() {
  for (const model of Object.values(MODELS)) {
    for (const f of model.files) {
      const file = join(root, model.repo, f.path);
      if (existsSync(file) && sha(readFileSync(file)) === f.sha256) { console.log(`ok   ${model.repo}/${f.path}`); continue; }
      const url = `https://huggingface.co/${model.repo}/resolve/${model.commit}/${f.path}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      const buf = new Uint8Array(await res.arrayBuffer());
      const got = sha(buf);
      if (got !== f.sha256) throw new Error(`${model.repo}/${f.path}: sha256 ${got}, expected ${f.sha256}`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.part`, buf);
      renameSync(`${file}.part`, file);
      console.log(`got  ${model.repo}/${f.path} ${buf.length} bytes`);
    }
  }
}

main().catch((err: unknown) => { console.error(err); process.exitCode = 1; });

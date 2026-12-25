/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { modelKept, modelsSize, removeModels } from './client';
import { MODELS } from './models';

const url = (path: string) => `https://example.test/models/${MODELS['en-ru'].repo}/${path}`;

test('a cut download is not a kept model, its files are counted and can be removed', async () => {
  let cached = ['config.json', 'tokenizer.json', 'onnx/encoder_model_quantized.onnx'];
  const before = globalThis.caches;
  const fake = { open: async () => ({ keys: async () => cached.map((p) => ({ url: url(p) })) }), delete: async () => { cached = []; return true; } };
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: fake });
  try {
    expect(await modelKept('en-ru')).toBe(false);
    expect(await modelsSize()).toBeGreaterThan(50_000_000);
    cached = [...cached, 'onnx/decoder_model_merged_quantized.onnx'];
    expect(await modelKept('en-ru')).toBe(true);
    await removeModels();
    expect(await modelsSize()).toBe(0);
  } finally {
    Object.defineProperty(globalThis, 'caches', { configurable: true, value: before });
  }
});

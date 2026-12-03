/// <reference lib="esnext" />
// The translation models (plan section 6, owner Q3): Opus-MT by Helsinki-NLP (CC BY 4.0) in the ONNX form of
// Xenova, int8 ("quantized"). They are served by this site from models/<repo>/, fetched in CI by
// scripts/fetch-models.ts from the pinned commits below and checked by sha256; nobody else is contacted by the page
import type { Lang } from '../doc/model';

export type Pair = 'en-ru' | 'ru-en';
export type ModelFile = { path: string; size: number; sha256: string };
export type Model = { repo: string; commit: string; files: ModelFile[] };

const files = (cfg: string, gen: string, tok: string, enc: string, dec: string): ModelFile[] => [
  { path: 'config.json', size: 1376, sha256: cfg },
  { path: 'generation_config.json', size: 293, sha256: gen },
  { path: 'tokenizer.json', size: 7205388, sha256: '981cd3d9fef6bb4dda8082afda716b65deb6717cb3ef35ac0b57002c09dec2bb' },
  { path: 'tokenizer_config.json', size: 280, sha256: tok },
  { path: 'onnx/encoder_model_quantized.onnx', size: 51628446, sha256: enc },
  { path: 'onnx/decoder_model_merged_quantized.onnx', size: 58931576, sha256: dec },
];

export const MODELS: Record<Pair, Model> = {
  'en-ru': {
    repo: 'Xenova/opus-mt-en-ru',
    commit: 'e050376e960175e8ddc5cff85025dc8436cddd68',
    files: files(
      'db16bf0ea7bac239273214c3b9ab44577884227371a9a25e0191b7baf8d6f167',
      '885345001ac4f978b5e295a04eb6bd6c346ebc7381e30d5b3dd927b178d8a5ef',
      'cafb5494f14bc8d395cc02ddaeeb0f8d85b0d9e20fd48371b5edc104cc2020ba',
      '97f28d8295d231b7da721ded06fa8c034787df2122cd8f85b904abdc4d15bd53',
      '7efefcd793a5663bc204224a92a123524f3dfe2ffad59e5f73d6734d1b11ad04',
    ),
  },
  'ru-en': {
    repo: 'Xenova/opus-mt-ru-en',
    commit: 'afe8c6c738ec81b6d033fd8f44f9678a639a7c67',
    files: files(
      '60dc7d0906dbe42a1d740cdd7e84ce1534685b81fbe16005a0301adac69086ce',
      '9bcb507fa6117b07870df6627294b878b0710a55bc3abc9cf0db980e0c48fe2c',
      'c0710ba5ee70ccb2d0e6b0092139d00f370b9c4783c4b077584cb3cc8f7ac4e0',
      'c10df0466540534bb70c4402d539c349b8bfa9968184cad89f51408cf13e7eb7',
      '25e7ff97b201bce64ab9c39749761d657b70b8602bcbc1ce01c67f713e90ffdf',
    ),
  },
};

/** The browser cache the engine keeps downloaded model files in (one origin for every app: prefixed) */
export const MODEL_CACHE = 'listen-models-v1';

/** The direction a document is translated in, null for a language without a model */
export function pairFor(lang: Lang): Pair | null {
  return lang === 'en' ? 'en-ru' : lang === 'ru' ? 'ru-en' : null;
}

export const targetOf = (pair: Pair): Lang => (pair === 'en-ru' ? 'ru' : 'en');
export const sourceOf = (pair: Pair): Lang => (pair === 'en-ru' ? 'en' : 'ru');
/** The language on the page: the text's own, or the translation's when the translation is read */
export const shownLang = (pair: Pair, translated: boolean): Lang => (translated ? targetOf(pair) : sourceOf(pair));

/** Bytes a browser downloads once for a direction */
export function modelBytes(pair: Pair): number {
  return MODELS[pair].files.reduce((n, f) => n + f.size, 0);
}

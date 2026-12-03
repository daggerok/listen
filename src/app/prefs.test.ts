/// <reference types="bun" />
/// <reference lib="esnext" />
// Voices, settings, the library rules, the PR 1 document moving in, and the steps: the small rules around the player
import { expect, test } from 'bun:test';
import { dropLegacy, readLegacy } from './legacy';
import { byteSize, currentId, docId, memoryStore, openedMeta, percent, setCurrentId, sizeParts, sortLibrary, validPos, type DocMeta } from './library';
import { clampRate, clampTextSize, DEFAULT_SETTINGS, nextRate, readSettings, saveSettings } from './settings';
import { stepStates } from './steps';
import { normLang, pickVoice, voicesFor, type Voice } from './voices';
import type { Extracted } from '../doc/model';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, keys: () => Array.from(m.keys()) };
};
const V = (name: string, lang: string, localService = true, def = false): Voice => ({ voiceURI: name, name, lang, localService, default: def });

test('voices: saved first, else the owner\'s default, else a local voice; other online voices never picked by themselves', () => {
  const list = [V('Google US English', 'en-US', false), V('Alex', 'en-US'), V('Daniel', 'en-GB'), V('Milena', 'ru_RU'), V('Google русский', 'ru-RU', false)];
  expect(pickVoice(list, 'en', '')?.name).toBe('Alex');
  expect(pickVoice(list, 'en', 'Daniel')?.name).toBe('Daniel');
  expect(pickVoice(list, 'en', 'gone')?.name).toBe('Alex');
  expect(pickVoice(list, 'ru', '')?.name).toBe('Milena');
  expect(pickVoice([V('Google русский', 'ru-RU', false)], 'ru', '')).toBeNull();
  const chrome = [...list, V('Google UK English Male', 'en-GB', false)];
  expect(pickVoice(chrome, 'en', '')?.name).toBe('Google UK English Male');
  expect(pickVoice(chrome, 'en', 'Daniel')?.name).toBe('Daniel');
  expect(pickVoice(chrome, 'ru', '')?.name).toBe('Milena');
  expect(voicesFor(list, 'ru').online.map((v) => v.name)).toEqual(['Google русский']);
  expect(normLang('ru_ru')).toBe('ru-RU');
  expect(voicesFor([V('Bubbles', 'en-US', true, true), V('Samantha', 'en-US')], 'en').local.map((v) => v.name)).toEqual(['Samantha']);
  expect(pickVoice([V('Zarvox', 'en-US', true, true), V('Samantha', 'en-US')], 'en', '')?.name).toBe('Samantha');
});

test('settings: defaults, junk, clamped rate, the speed chip cycle', () => {
  const s = memory();
  expect(readSettings(s)).toEqual(DEFAULT_SETTINGS);
  s.setItem('listen-settings', '{"rate":9,"equations":"skip","keepAwake":false,"voiceEn":3}');
  expect(readSettings(s)).toEqual({ rate: 2, voiceEn: '', voiceRu: '', equations: 'skip', keepAwake: false, skipTables: true, textSize: 100, stressMarks: false });
  s.setItem('listen-settings', '{"skipTables":false}');
  expect(readSettings(s).skipTables).toBe(false);
  s.setItem('listen-settings', 'not json');
  expect(readSettings(s)).toEqual(DEFAULT_SETTINGS);
  saveSettings(s, { ...DEFAULT_SETTINGS, rate: 1.5 });
  expect(readSettings(s).rate).toBe(1.5);
  expect(clampRate(0.1)).toBe(0.5);
  expect([0.75, 1, 1.75, 2].map(nextRate)).toEqual([1, 1.25, 2, 0.75]);
  expect(readSettings({ getItem: () => { throw new Error('blocked'); } })).toEqual(DEFAULT_SETTINGS);
});

const DOC: Extracted = { title: 'T', name: '', type: 'paste', lang: 'en', blocks: [{ kind: 'p', text: 'A.' }, { kind: 'p', text: 'B.' }], chapters: [] };

test('library: the same text gets the same id, reopening keeps the place and the switches', async () => {
  const id = docId(DOC);
  expect(docId({ ...DOC, title: 'Other title' })).toBe(id);
  expect(docId({ ...DOC, blocks: [{ kind: 'p', text: 'A.' }, { kind: 'p', text: 'C.' }] })).not.toBe(id);
  expect(docId({ ...DOC, type: 'txt' })).not.toBe(id);
  const size = byteSize(DOC);
  expect(size).toBe(new TextEncoder().encode(JSON.stringify(DOC)).length);
  const first = openedMeta(undefined, DOC, id, size, 100);
  expect(first).toEqual({ id, title: 'T', lang: 'en', type: 'paste', size, addedAt: 100, openedAt: 100, pos: null, progress: 0, skips: {} });
  const read = { ...first, pos: { block: 1, sent: 0 }, progress: 0.5, skips: { 0: true } };
  const again = openedMeta(read, { ...DOC, pages: 3 }, id, size, 200);
  expect([again.addedAt, again.openedAt, again.pos, again.progress, again.skips, again.pages]).toEqual([100, 200, { block: 1, sent: 0 }, 0.5, { 0: true }, 3]);

  const store = memoryStore();
  await store.put(first, DOC);
  await store.putMeta(read);
  await store.putMeta({ ...read, id: 'gone' }); // a record without its text is never kept
  expect((await store.list()).map((m) => [m.id, m.progress])).toEqual([[id, 0.5]]);
  expect((await store.getDoc(id))?.title).toBe('T');
  await store.remove(id);
  expect(await store.list()).toEqual([]);
  expect(await store.getDoc(id)).toBeNull();
});

test('library: last opened first, positions checked, percent and sizes for the list, the current id', () => {
  const m = (id: string, openedAt: number) => ({ id, openedAt }) as DocMeta;
  expect(sortLibrary([m('a', 1), m('b', 3), m('c', 2)]).map((x) => x.id)).toEqual(['b', 'c', 'a']);
  expect(validPos({ block: 1, sent: 0 }, 2)).toEqual({ block: 1, sent: 0 });
  expect([validPos({ block: 2, sent: 0 }, 2), validPos(null, 2), validPos({ block: -1, sent: 0 }, 2)]).toEqual([null, null, null]);
  expect([0, 0.001, 0.5, 0.996, 1, Number.NaN].map(percent)).toEqual([0, 1, 50, 99, 100, 0]);
  expect([500, 300 * 1024, 2.25 * 1024 * 1024, 300 * 1024 * 1024, 5 * 1024 * 1024 * 1024].map(sizeParts))
    .toEqual([{ n: '1', unit: 'KB' }, { n: '300', unit: 'KB' }, { n: '2.3', unit: 'MB' }, { n: '300', unit: 'MB' }, { n: '5.0', unit: 'GB' }]);
  const s = memory();
  expect(currentId(s)).toBeNull();
  setCurrentId(s, 'd1');
  expect(currentId(s)).toBe('d1');
  setCurrentId(s, null);
  expect(currentId(s)).toBeNull();
});

test('the PR 1 document moves in: read with its place, a broken one is null, drop clears both keys', () => {
  const s = memory();
  expect(readLegacy(s)).toBeNull();
  s.setItem('listen-last', JSON.stringify(DOC));
  s.setItem('listen-last-pos', '{"block":1,"sent":0}');
  expect(readLegacy(s)).toEqual({ doc: DOC, pos: { block: 1, sent: 0 } });
  s.setItem('listen-last-pos', '{"block":7,"sent":0}');
  expect(readLegacy(s)?.pos).toBeNull();
  s.setItem('listen-last', 'not json');
  expect(readLegacy(s)).toBeNull();
  dropLegacy(s);
  expect(s.keys()).toEqual([]);
});

test('steps follow the state', () => {
  const base = { hasDoc: false, extracting: null, failed: false, playing: false, started: false };
  expect(stepStates(base).map((s) => s.status)).toEqual(['todo', 'todo', 'todo']);
  expect(stepStates({ ...base, extracting: { done: 1, all: 4 } })[1]).toEqual({ id: 'text', status: 'running', progress: 0.25 });
  expect(stepStates({ ...base, failed: true }).map((s) => s.status)).toEqual(['done', 'error', 'todo']);
  expect(stepStates({ ...base, hasDoc: true, playing: true }).map((s) => s.status)).toEqual(['done', 'done', 'running']);
});

test('text size: whole steps inside 70..150 percent, junk is 100', () => {
  expect([100, 72, 108, 10, 400].map(clampTextSize)).toEqual([100, 70, 110, 70, 150]);
  expect([undefined, '120', Number.NaN].map(clampTextSize)).toEqual([100, 100, 100]);
  const s = memory();
  saveSettings(s, { ...DEFAULT_SETTINGS, textSize: 125 });
  expect(readSettings(s).textSize).toBe(125);
  s.setItem('listen-settings', '{"textSize":999}');
  expect(readSettings(s).textSize).toBe(150);
});

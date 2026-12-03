/// <reference types="bun" />
/// <reference lib="esnext" />
// Voices, settings, the last document and the steps: the small rules around the player
import { expect, test } from 'bun:test';
import { forget, loadDoc, loadPos, saveDoc, savePos } from './last';
import { clampRate, clampTextSize, DEFAULT_SETTINGS, nextRate, readSettings, saveSettings } from './settings';
import { stepStates } from './steps';
import { normLang, pickVoice, voicesFor, type Voice } from './voices';
import type { Extracted } from '../doc/model';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, keys: () => Array.from(m.keys()) };
};
const V = (name: string, lang: string, localService = true, def = false): Voice => ({ voiceURI: name, name, lang, localService, default: def });

test('voices: saved first, else a local voice of the language; online voices never picked by themselves', () => {
  const list = [V('Google US English', 'en-US', false), V('Alex', 'en-US'), V('Daniel', 'en-GB'), V('Milena', 'ru_RU'), V('Google русский', 'ru-RU', false)];
  expect(pickVoice(list, 'en', '')?.name).toBe('Alex');
  expect(pickVoice(list, 'en', 'Daniel')?.name).toBe('Daniel');
  expect(pickVoice(list, 'en', 'gone')?.name).toBe('Alex');
  expect(pickVoice(list, 'ru', '')?.name).toBe('Milena');
  expect(pickVoice([V('Google русский', 'ru-RU', false)], 'ru', '')).toBeNull();
  expect(voicesFor(list, 'ru').online.map((v) => v.name)).toEqual(['Google русский']);
  expect(normLang('ru_ru')).toBe('ru-RU');
  expect(voicesFor([V('Bubbles', 'en-US', true, true), V('Samantha', 'en-US')], 'en').local.map((v) => v.name)).toEqual(['Samantha']);
  expect(pickVoice([V('Zarvox', 'en-US', true, true), V('Samantha', 'en-US')], 'en', '')?.name).toBe('Samantha');
});

test('settings: defaults, junk, clamped rate, the speed chip cycle', () => {
  const s = memory();
  expect(readSettings(s)).toEqual(DEFAULT_SETTINGS);
  s.setItem('listen-settings', '{"rate":9,"equations":"skip","keepAwake":false,"voiceEn":3}');
  expect(readSettings(s)).toEqual({ rate: 2, voiceEn: '', voiceRu: '', equations: 'skip', keepAwake: false, textSize: 100 });
  s.setItem('listen-settings', 'not json');
  expect(readSettings(s)).toEqual(DEFAULT_SETTINGS);
  saveSettings(s, { ...DEFAULT_SETTINGS, rate: 1.5 });
  expect(readSettings(s).rate).toBe(1.5);
  expect(clampRate(0.1)).toBe(0.5);
  expect([0.75, 1, 1.75, 2].map(nextRate)).toEqual([1, 1.25, 2, 0.75]);
  expect(readSettings({ getItem: () => { throw new Error('blocked'); } })).toEqual(DEFAULT_SETTINGS);
});

test('the last document and position: saved, validated, forgotten; a refused write keeps nothing half done', () => {
  const s = memory();
  const doc: Extracted = { title: 'T', name: '', type: 'paste', lang: 'en', blocks: [{ kind: 'p', text: 'A.' }, { kind: 'p', text: 'B.' }], chapters: [] };
  expect(saveDoc(s, doc)).toBe(true);
  savePos(s, { block: 1, sent: 0 });
  expect(loadDoc(s)?.title).toBe('T');
  expect(loadPos(s, 2)).toEqual({ block: 1, sent: 0 });
  expect(loadPos(s, 1)).toBeNull();
  expect(s.keys().every((k) => k.startsWith('listen'))).toBe(true);
  forget(s);
  expect(loadDoc(s)).toBeNull();
  const full = { ...memory(), setItem: () => { throw new Error('quota'); } };
  expect(saveDoc(full, doc)).toBe(false);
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

/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The library keeps a text until the listener deletes it, and then nothing of it stays: the whole page on happy-dom
// over a memory store the tests can look into and break; speech and the translation engine are silent stubs
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterAll, afterEach, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import * as db from '../app/db';
import { memoryStore, type LibraryStore } from '../app/library';
import * as client from '../engine/client';

let store: LibraryStore;
let keys: Set<string>; // translations in the store now
let unmount: (() => Promise<void>) | null = null;
const spies: Array<{ mockRestore(): void }> = [];

beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://localhost:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const mq = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
  window.matchMedia = mq as unknown as typeof window.matchMedia;
  class Utter { lang = ''; rate = 1; volume = 1; voice: unknown = null; onend = null; onerror = null; constructor(public text: string) {} }
  const synth = { getVoices: () => [{ voiceURI: 'Milena', name: 'Milena', lang: 'ru-RU', localService: true, default: true }], speak() {}, cancel() {}, addEventListener() {} };
  Object.assign(globalThis, { speechSynthesis: synth, SpeechSynthesisUtterance: Utter });
  Object.assign(window, { speechSynthesis: synth, SpeechSynthesisUtterance: Utter });
});
afterAll(() => GlobalRegistrator.unregister());

beforeEach(async () => {
  localStorage.clear();
  (await import('../app/i18n')).setLang('en'); // one language for all test files: another one may have left Russian
  const memory = memoryStore();
  keys = new Set();
  store = {
    ...memory,
    putTexts: async (key, texts) => { keys.add(key); await memory.putTexts(key, texts); },
    remove: async (id) => { Array.from(keys).forEach((k) => { if (k.startsWith(`${id}:`)) keys.delete(k); }); await memory.remove(id); },
  };
  spies.push(spyOn(db, 'idbStore').mockImplementation(async () => store));
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  spies.splice(0).forEach((s) => s.mockRestore());
});

const wait = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const act = async (f: () => void) => { const react = await import('react'); await react.act(async () => { f(); await wait(); }); };
const $ = (q: string) => document.querySelector(q) as HTMLElement;
const button = (text: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === text) as HTMLButtonElement;

async function open(): Promise<void> {
  const { createRoot } = await import('react-dom/client');
  const { App } = await import('./App');
  await unmount?.();
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot($('#root'));
  await act(() => root.render(<App />));
  unmount = () => act(() => root.unmount());
}

async function paste(text: string): Promise<void> {
  await act(() => $('[data-open-button]').click());
  await act(() => {
    const area = $('textarea') as HTMLTextAreaElement;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(area, text);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(() => (Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Read aloud')) as HTMLButtonElement).click());
}

const notes = (monday: string) => ['Weekly notes', monday, 'The plan is the same.', 'Call the office.', 'Buy some paper.'].join('\n\n');

test('a pasted text much like another one with the same first line: both stay', async () => {
  await open();
  await paste(notes('Monday was fine.'));
  await paste(notes('Tuesday was bad.'));
  expect((await store.list()).map((m) => m.title)).toEqual(['Weekly notes', 'Weekly notes']);
});

test('a failed read keeps the text and says so, the next try opens it', async () => {
  await open();
  await paste(notes('Monday was fine.'));
  const read = store.getDoc;
  store.getDoc = async () => { throw new Error('UnknownError'); };
  await open(); // the text open last time opens by itself, and cannot be read
  expect($('[data-unread]')).toBeTruthy();
  expect((await store.list()).length).toBe(1);
  await act(() => $('[data-continue]').click());
  expect($('[data-unread]')).toBeTruthy();
  expect((await store.list()).length).toBe(1);
  store.getDoc = read;
  await act(() => $('[data-continue]').click());
  expect($('[data-unread]')).toBeNull();
  expect(document.querySelectorAll('[data-s]').length).toBeGreaterThan(0);
});

test('a record whose text is really gone leaves the list', async () => {
  await open();
  await paste(notes('Monday was fine.'));
  store.getDoc = async () => null;
  await open();
  expect((await store.list()).length).toBe(0);
});

// playing: a stopped job is started again by the player, so the text has to close first
for (const playing of [false, true]) {
  test(`a text deleted while it is translated${playing ? ' and read aloud' : ''} leaves no translation behind`, async () => {
    let calls = 0;
    spies.push(spyOn(client, 'modelKept').mockImplementation(async () => true));
    spies.push(spyOn(client.workerTranslator, 'translate').mockImplementation((_, texts) => {
      calls += 1;
      return calls > 3 ? new Promise(() => undefined) : Promise.resolve(texts.map(() => 'Перевод.'));
    }));
    await open();
    await paste(notes('Monday was fine.'));
    await act(() => $('[data-translate-button]').click());
    expect(calls).toBe(4); // three paragraphs done and not written yet, the fourth on its way
    if (playing) {
      await act(() => $('[data-play]').click());
      expect($('[data-play]').getAttribute('data-play')).toBe('playing');
    }
    await act(() => $('[data-open-button]').click());
    await act(() => $('[aria-label="Delete Weekly notes"]').click());
    await act(() => button('Delete').click());
    await wait(30);
    expect((await store.list()).length).toBe(0);
    expect(Array.from(keys)).toEqual([]);
    expect(localStorage.getItem('listen-current')).toBeNull();
  });
}

// a drop does not go through the library page, so nothing reads the list again on the way
async function drop(text: string): Promise<void> {
  await act(() => {
    const e = new Event('drop', { cancelable: true });
    Object.defineProperty(e, 'dataTransfer', { value: { files: [new File([text], 'notes.txt', { type: 'text/plain' })] } });
    window.dispatchEvent(e);
  });
  await wait(30);
}

test('the open file dropped again keeps the place reached since the library was last read', async () => {
  await open();
  await drop(notes('Monday was fine.'));
  await open(); // the list is read now, the place moves after it
  await act(() => $('[data-s="3:0"]').click());
  expect((await store.list())[0]?.pos).toEqual({ block: 3, sent: 0 });
  await drop(notes('Monday was fine.'));
  expect((await store.list()).map((m) => m.pos)).toEqual([{ block: 3, sent: 0 }]);
});

test('a broken engine is asked once while the done paragraphs are read, and the library keeps the player', async () => {
  let calls = 0;
  spies.push(spyOn(client, 'modelKept').mockImplementation(async () => true));
  spies.push(spyOn(client.workerTranslator, 'translate').mockImplementation((_, texts) => {
    calls += 1;
    return calls > 3 ? Promise.reject(new Error('engine')) : Promise.resolve(texts.map(() => 'Перевод.'));
  }));
  await open();
  await paste(notes('Monday was fine.'));
  await act(() => $('[data-translate-button]').click());
  const asked = calls;
  await act(() => $('[data-play]').click());
  await wait(30);
  expect(calls).toBe(asked);
  await act(() => $('[data-open-button]').click());
  expect($('[data-play]').getAttribute('data-play')).toBe('playing');
  await act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); });
  expect($('[data-play]').getAttribute('data-play')).not.toBe('playing');
});

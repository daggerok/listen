/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// UI smoke on happy-dom with a stubbed speechSynthesis (nothing sounds): paste text -> sentences on screen, ▶ speaks
// the first sentence, a click on a sentence reads from there, the language button switches the UI, panels slide,
// the text is in the library (memory store: happy-dom has no IndexedDB) with its place
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterAll, beforeAll, expect, test } from 'bun:test';

const spoken: string[] = [];

beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://localhost:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const mq = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
  window.matchMedia = mq as unknown as typeof window.matchMedia;
  globalThis.matchMedia = window.matchMedia;
  class Utter { text: string; lang = ''; rate = 1; volume = 1; voice: unknown = null; onend: (() => void) | null = null; onerror: ((e: { error: string }) => void) | null = null; constructor(t: string) { this.text = t; } }
  const synth = {
    getVoices: () => [{ voiceURI: 'Alex', name: 'Alex', lang: 'en-US', localService: true, default: true }, { voiceURI: 'Milena', name: 'Milena', lang: 'ru-RU', localService: true, default: false }],
    speak: (u: Utter) => { if (u.text.trim()) spoken.push(u.text); },
    cancel: () => undefined,
    addEventListener: () => undefined,
  };
  Object.assign(globalThis, { speechSynthesis: synth, SpeechSynthesisUtterance: Utter });
  Object.assign(window, { speechSynthesis: synth, SpeechSynthesisUtterance: Utter });
});
afterAll(() => GlobalRegistrator.unregister());

const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));

test('paste, read, pick a sentence, switch language, open settings', async () => {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { App } = await import('./App');
  localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root') as HTMLElement);
  await act(async () => { root.render(<App />); await wait(20); });

  const area = document.querySelector('textarea') as HTMLTextAreaElement;
  expect(area).toBeTruthy();
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    set?.call(area, 'First sentence here. Second one follows.\n\nЭто русский абзац для проверки голоса.');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const readAloud = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Read aloud')) as HTMLButtonElement;
  await act(async () => { readAloud.click(); });
  expect(document.querySelectorAll('[data-s]').length).toBe(3);
  expect(localStorage.getItem('listen-current')).toMatch(/^d[0-9a-f]{8}/);

  const play = document.querySelector('[data-play]') as HTMLButtonElement;
  await act(async () => { play.click(); await wait(); });
  expect(spoken).toEqual(['First sentence here.']);
  expect(document.querySelector('[data-play]')?.getAttribute('data-play')).toBe('playing');
  expect(document.querySelector('.cur')?.textContent).toContain('First sentence here.');

  const third = document.querySelector('[data-s="1:0"]') as HTMLElement;
  await act(async () => { third.click(); await wait(); });
  expect(spoken[spoken.length - 1]).toBe('Это русский абзац для проверки голоса.');

  // a paragraph back with its button, a paragraph forward with Shift+Right; the toolbar says the original is read
  await act(async () => { (document.querySelector('[data-jump="paragraph-back"]') as HTMLButtonElement).click(); await wait(); });
  expect(spoken[spoken.length - 1]).toBe('First sentence here.');
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true })); await wait(); });
  expect(spoken[spoken.length - 1]).toBe('Это русский абзац для проверки голоса.');
  expect(document.querySelector('[data-translate-button]')?.getAttribute('data-translate-button')).toBe('off');

  const langButton = document.querySelector('[data-lang-button]') as HTMLButtonElement;
  await act(async () => { langButton.click(); });
  expect(document.documentElement.lang).toBe('ru');
  expect(document.querySelector('[data-play]')?.getAttribute('aria-label')).toBe('Пауза');

  const gear = document.querySelector('[aria-controls="settings-wrap"]') as HTMLButtonElement;
  await act(async () => { gear.click(); });
  expect(document.getElementById('settings-wrap')?.className).toContain('open');
  expect(localStorage.getItem('listen-panel-settings')).toBe('open');

  const contents = document.querySelector('[aria-controls="contents-wrap"]') as HTMLButtonElement;
  await act(async () => { contents.click(); });
  expect(document.getElementById('contents-wrap')?.className).toContain('open');
  expect(document.querySelectorAll('[data-contents-row]').length).toBe(1);

  const library = document.querySelector('[data-open-button]') as HTMLButtonElement;
  await act(async () => { library.click(); await wait(20); });
  const rows = document.querySelectorAll('[data-library-row]');
  expect(rows.length).toBe(1);
  expect(rows[0]?.textContent).toMatch(/[1-9]\d?%/);
  expect(Object.keys(localStorage).every((k) => k.startsWith('listen'))).toBe(true);
  await act(async () => { root.unmount(); });
});

test('theme: another tab saved a mode -> the page follows it and writes nothing; other keys change nothing; a removed key means system', async () => {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { App } = await import('./App');
  localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root') as HTMLElement);
  await act(async () => { root.render(<App />); await wait(20); });
  const button = () => document.querySelector('[data-theme-button]') as HTMLButtonElement;
  expect(button().getAttribute('data-theme-button')).toBe('system');
  const send = async (key: string, newValue: string | null) => act(async () => { window.dispatchEvent(new StorageEvent('storage', { key, newValue })); await wait(); });
  await send('listen-theme', 'dark');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(button().getAttribute('data-theme-button')).toBe('dark');
  expect(button().textContent).toContain('🌙');
  expect(localStorage.getItem('listen-theme')).toBeNull();
  await send('other-theme', 'light');
  expect(button().getAttribute('data-theme-button')).toBe('dark');
  await send('listen-theme', 'light');
  expect(document.documentElement.classList.contains('dark')).toBe(false);
  expect(button().textContent).toContain('☀');
  await send('listen-theme', null);
  expect(button().getAttribute('data-theme-button')).toBe('system');
  expect(button().textContent).toContain('A');
  expect(localStorage.getItem('listen-theme')).toBeNull();
  await act(async () => { root.unmount(); });
});

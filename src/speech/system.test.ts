/// <reference types="bun" />
/// <reference lib="esnext" />
// The system speech port over a stubbed speechSynthesis. Chrome 158 on macOS hangs speech for the whole browser when
// an utterance is cancelled before it starts (2026-12-03): cancel only while busy, never cancel an unstarted one
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { systemSpeech } from './system';

type Utter = { text: string; lang: string; rate: number; voice: unknown; onstart?: () => void; onend?: () => void; onerror?: (e: { error: string }) => void };
let queue: Utter[] = [];
let voiceList: Array<{ voiceURI: string; name: string; lang: string; localService: boolean; default: boolean }> = [];
let cancels = 0;
const saved: Record<string, unknown> = {};
const g = globalThis as unknown as Record<string, unknown>;

beforeEach(() => {
  queue = [];
  voiceList = [{ voiceURI: 'Samantha', name: 'Samantha', lang: 'en-US', localService: true, default: true }];
  cancels = 0;
  saved.s = g.speechSynthesis;
  saved.u = g.SpeechSynthesisUtterance;
  g.SpeechSynthesisUtterance = function (this: Utter, text: string) { this.text = text; } as unknown;
  g.speechSynthesis = {
    speak(u: Utter) { queue.push(u); },
    cancel() { cancels += 1; const q = queue; queue = []; q.forEach((u) => u.onerror?.({ error: 'canceled' })); },
    getVoices: () => voiceList,
    get speaking() { return queue.length > 0; },
    pending: false,
  };
});
afterEach(() => { g.speechSynthesis = saved.s; g.SpeechSynthesisUtterance = saved.u; });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const port = () => systemSpeech(() => null, 40);

test('an utterance that never starts fails with no-start once and is NOT cancelled (that hangs Chrome)', async () => {
  const errors: string[] = [];
  let done = 0;
  port().speak({ text: 'Hello.', lang: 'en', rate: 1 }, () => { done += 1; }, (e) => errors.push(e));
  await wait(80);
  expect(errors).toEqual(['no-start']);
  expect(done).toBe(0);
  expect(cancels).toBe(0);
  queue[0]?.onstart?.(); // it starts late: now it is cancelled, the page shows Paused
  expect(cancels).toBe(1);
  expect(errors).toEqual(['no-start']);
});

test('speak with nothing cancelled goes out at once, inside the tap (iOS needs that, no unlock utterance)', () => {
  port().speak({ text: 'Now.', lang: 'en', rate: 1 }, () => undefined, () => undefined);
  expect(queue.map((u) => u.text)).toEqual(['Now.']);
});

test('cancel while idle does not touch the engine; after a real cancel the next speak waits one task', async () => {
  const p = port();
  p.cancel();
  expect(cancels).toBe(0);
  p.speak({ text: 'One.', lang: 'en', rate: 1 }, () => undefined, () => undefined);
  queue[0]?.onstart?.();
  p.cancel();
  expect(cancels).toBe(1);
  p.speak({ text: 'Two.', lang: 'en', rate: 1 }, () => undefined, () => undefined);
  expect(queue.length).toBe(0);
  await wait(5);
  expect(queue.map((u) => u.text)).toEqual(['Two.']);
});

test('an utterance that starts is not failed by the watchdog, its end is reported once', async () => {
  const errors: string[] = [];
  let done = 0;
  port().speak({ text: 'Привет.', lang: 'ru', rate: 1.25 }, () => { done += 1; }, (e) => errors.push(e));
  await wait(5);
  const u = queue[0];
  expect(u?.lang).toBe('ru-RU');
  expect(u?.rate).toBe(1.25);
  u?.onstart?.();
  await wait(80);
  u?.onend?.();
  u?.onend?.();
  expect(errors).toEqual([]);
  expect(done).toBe(1);
  expect(cancels).toBe(0);
});

test('cancel stops the watchdog of the cancelled utterance', async () => {
  const errors: string[] = [];
  const p = port();
  p.speak({ text: 'One.', lang: 'en', rate: 1 }, () => undefined, (e) => errors.push(e));
  await wait(5);
  p.cancel();
  await wait(80);
  expect(errors).toEqual(['canceled']);
});

test('the next utterance gets its own watchdog: the first started, the second hangs', async () => {
  const errors: string[] = [];
  const p = port();
  p.speak({ text: 'One.', lang: 'en', rate: 1 }, () => {
    p.speak({ text: 'Two.', lang: 'en', rate: 1 }, () => undefined, (e) => errors.push('two ' + e));
  }, (e) => errors.push('one ' + e));
  await wait(5);
  queue[0]?.onstart?.();
  queue[0]?.onend?.();
  await wait(80);
  expect(errors).toEqual(['two no-start']);
});

test('no voices yet (Chrome, first second): the first sentence waits for them, then uses the chosen voice', async () => {
  voiceList = [];
  const p = systemSpeech(() => 'Moira', 40);
  p.speak({ text: 'Waits.', lang: 'en', rate: 1 }, () => undefined, () => undefined);
  expect(queue.length).toBe(0);
  voiceList = [{ voiceURI: 'Moira', name: 'Moira', lang: 'en-IE', localService: true, default: false }];
  await wait(150);
  expect(queue.map((u) => [u.text, (u.voice as { name?: string } | undefined)?.name, u.lang])).toEqual([['Waits.', 'Moira', 'en-IE']]);
});

test('an online voice (Chrome cuts it after about 15 s) gets a long sentence in parts, one after another; a local voice gets it whole', async () => {
  voiceList = [
    { voiceURI: 'Google UK English Male', name: 'Google UK English Male', lang: 'en-GB', localService: false, default: false },
    { voiceURI: 'Daniel', name: 'Daniel', lang: 'en-GB', localService: true, default: false },
  ];
  const long = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ') + '.';
  let ended = 0;
  systemSpeech(() => 'Google UK English Male', 40).speak({ text: long, lang: 'en', rate: 1 }, () => { ended += 1; }, () => undefined);
  expect(queue.length).toBe(1);
  expect(queue[0]!.text.length).toBeLessThanOrEqual(140);
  for (let i = 0; i < 10 && ended === 0; i += 1) { const u = queue[queue.length - 1]!; u.onstart?.(); u.onend?.(); }
  expect(ended).toBe(1);
  expect(queue.length).toBeGreaterThan(1);
  expect(queue.map((u) => u.text).join(' ')).toBe(long);
  queue = [];
  systemSpeech(() => 'Daniel', 40).speak({ text: long, lang: 'en', rate: 1 }, () => undefined, () => undefined);
  expect(queue.map((u) => u.text)).toEqual([long]);
});

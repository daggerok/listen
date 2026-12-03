/// <reference types="bun" />
/// <reference lib="esnext" />
// The system speech port over a stubbed speechSynthesis: the watchdog fails an utterance that never starts
// (Chrome on macOS hung its engine for every site on 2026-12-03), and stays quiet for one that starts
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { systemSpeech } from './system';

type Utter = { text: string; lang: string; rate: number; voice: unknown; onstart?: () => void; onend?: () => void; onerror?: (e: { error: string }) => void };
let queue: Utter[] = [];
let cancels = 0;
const saved: Record<string, unknown> = {};
const g = globalThis as unknown as Record<string, unknown>;

beforeEach(() => {
  queue = [];
  cancels = 0;
  saved.s = g.speechSynthesis;
  saved.u = g.SpeechSynthesisUtterance;
  g.SpeechSynthesisUtterance = function (this: Utter, text: string) { this.text = text; } as unknown;
  g.speechSynthesis = {
    speak(u: Utter) { queue.push(u); },
    cancel() { cancels += 1; const q = queue; queue = []; q.forEach((u) => u.onerror?.({ error: 'canceled' })); },
    getVoices: () => [],
  };
});
afterEach(() => { g.speechSynthesis = saved.s; g.SpeechSynthesisUtterance = saved.u; });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const port = () => systemSpeech(() => null, 40);

test('an utterance that never starts fails with no-start once and the engine is cancelled', async () => {
  const errors: string[] = [];
  let done = 0;
  port().speak({ text: 'Hello.', lang: 'en', rate: 1 }, () => { done += 1; }, (e) => errors.push(e));
  await wait(80);
  expect(errors).toEqual(['no-start']);
  expect(done).toBe(0);
  expect(cancels).toBe(1);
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

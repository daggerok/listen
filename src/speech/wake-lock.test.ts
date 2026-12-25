/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { keepAwake } from './wake-lock';

test('a pause while the lock is being granted releases it', async () => {
  let grant: () => void = () => undefined;
  let released = 0;
  const lock = { release: async () => { released += 1; } };
  const before = { navigator: globalThis.navigator, document: (globalThis as { document?: unknown }).document };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { wakeLock: { request: () => new Promise((ok) => { grant = () => ok(lock); }) } } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { visibilityState: 'visible', addEventListener() {} } });
  keepAwake(true);
  keepAwake(false);
  grant();
  await Promise.resolve();
  await Promise.resolve();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: before.navigator });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: before.document });
  expect(released).toBe(1);
});

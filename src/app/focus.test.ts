/// <reference types="bun" />
/// <reference lib="esnext" />
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { KEYS_ATTR, keysAfter, trackKeys } from './focus';

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

test('the ring turns on with Tab or a step along radios, off with a pointer press, and stays otherwise', () => {
  expect(keysAfter(false, { key: 'Tab', role: null })).toBe(true);
  expect(keysAfter(true, { pointer: true })).toBe(false);
  expect(keysAfter(false, { key: 'ArrowRight', role: 'radio' })).toBe(true);
  // a panel opened by a click, then Esc: no ring when the focus goes back to its button
  expect(keysAfter(false, { key: 'Escape', role: null })).toBe(false);
  expect(keysAfter(true, { key: 'Escape', role: null })).toBe(true);
  // the arrows that step a sentence back or forward and Space that plays are not a walk over the controls
  expect(keysAfter(false, { key: 'ArrowRight', role: null })).toBe(false);
  expect(keysAfter(false, { key: ' ', role: 'button' })).toBe(false);
});

test('trackKeys marks <html> while the keys walk the page and stops when asked', () => {
  const root = document.documentElement;
  root.removeAttribute(KEYS_ATTR);
  const stop = trackKeys(document);
  const button = document.createElement('button');
  document.body.appendChild(button);
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(true);
  button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(false);
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(false);
  stop();
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(false);
  button.remove();
});

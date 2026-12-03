/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { onePlayer, type Channel } from './one-player';

/** Channels of several tabs: a message goes to every other tab, never back to its own (like BroadcastChannel) */
function tabs(n: number): Channel[] {
  const all: Channel[] = [];
  for (let i = 0; i < n; i += 1) {
    const me: Channel = {
      onmessage: null,
      postMessage: (m) => all.forEach((c) => { if (c !== me) c.onmessage?.({ data: m } as MessageEvent); }),
      close: () => { all.splice(all.indexOf(me), 1); },
    };
    all.push(me);
  }
  return all.slice();
}

test('a tab that starts reading pauses every other tab, never itself; a closed tab hears nothing', () => {
  const [a, b, c] = tabs(3);
  const paused: string[] = [];
  const ta = onePlayer(a!, () => paused.push('a'));
  onePlayer(b!, () => paused.push('b'));
  const tc = onePlayer(c!, () => paused.push('c'));
  ta.started();
  expect(paused).toEqual(['b', 'c']);
  tc.close();
  paused.length = 0;
  ta.started();
  expect(paused).toEqual(['b']);
});

test('no channel in this browser: nothing breaks', () => {
  const one = onePlayer(null, () => { throw new Error('never'); });
  one.started();
  one.close();
});

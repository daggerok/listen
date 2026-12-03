/// <reference lib="esnext" />
// One Listen tab speaks at a time (owner 2026-12-03: the voice of a tab in the background went on while the tab on
// screen showed ▶ and another place). Chrome has one speech queue for the whole browser, so a tab that starts
// reading tells the others over a BroadcastChannel and they pause. The channel is a port: null where the browser
// has none, a fake in tests
export const PLAYER_CHANNEL = 'listen-player';

export type Channel = { postMessage(m: unknown): void; onmessage: ((e: MessageEvent) => void) | null; close(): void };

export function browserChannel(): Channel | null {
  try { return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(PLAYER_CHANNEL); } catch { return null; }
}

/** started(): this tab began reading, the others pause; pause runs when another tab begins */
export function onePlayer(channel: Channel | null, pause: () => void) {
  if (channel) channel.onmessage = (e) => { if (e.data === 'play') pause(); };
  return {
    started() { channel?.postMessage('play'); },
    close() { if (channel) { channel.onmessage = null; channel.close(); } },
  };
}

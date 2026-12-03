/// <reference lib="esnext" />
// A test double of the speech port: records what is spoken, finishes or fails the current utterance on demand
import type { SpeechPort, Utterance } from '../app/player';

export function fakeSpeech() {
  const spoken: Utterance[] = [];
  let current: { done: () => void; fail: (e: string) => void } | null = null;
  let cancels = 0;
  const port: SpeechPort = {
    speak(u, done, fail) { spoken.push(u); current = { done, fail }; },
    cancel() { cancels += 1; const c = current; current = null; c?.fail('interrupted'); },
  };
  return {
    port,
    spoken,
    texts: () => spoken.map((u) => u.text),
    cancels: () => cancels,
    /** the voice finished the current utterance */
    finish() { const c = current; current = null; c?.done(); },
    error(e: string) { const c = current; current = null; c?.fail(e); },
    busy: () => current !== null,
  };
}

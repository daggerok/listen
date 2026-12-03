/// <reference lib="esnext" />
// The browser's speechSynthesis as the player's SpeechPort (plan section 4.2). Rules found on Chrome 158, macOS
// (2026-12-03, lesson chrome-mac-speech-hang):
// - an utterance cancelled in the task it was queued in, before it started, hangs speech for the whole browser until
//   Chrome is restarted. So cancel() runs only when something is speaking or pending, there is no "unlock" utterance,
//   and the watchdog never cancels an utterance that has not started
// - speak() right after a real cancel() goes through setTimeout(0) (Chrome drops an utterance queued in the task of a
//   cancel); otherwise it speaks at once, inside the tap, which is what iOS needs for the first utterance
// - a watchdog reports 'no-start' when an utterance has not started after NO_START_MS; if it starts later it is
//   cancelled then (cancel after start is safe) so the page does not talk while it shows Paused
// Voices load asynchronously (voiceschanged, plus polling for 2 s where the event never fires)
import { createStore } from '../shared/store';
import type { Lang } from '../doc/model';
import type { SpeechPort, Utterance } from '../app/player';
import type { Voice } from '../app/voices';
import { toChunks } from '../app/chunks';

export const speechSupported = (): boolean => typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';

/** The voices the browser offers, updated when they arrive */
export const voices = createStore<Voice[]>([]);
let raw: SpeechSynthesisVoice[] = [];

/** Reads the browser's voices into `raw` and the store; true when there are some */
function readVoices(): boolean {
  raw = speechSynthesis.getVoices();
  voices.set(raw.map((v) => ({ voiceURI: v.voiceURI, name: v.name, lang: v.lang, localService: v.localService, default: v.default })));
  return raw.length > 0;
}

export function loadVoices(): void {
  if (!speechSupported()) return;
  const read = readVoices;
  if (read()) return;
  speechSynthesis.addEventListener('voiceschanged', read);
  let tries = 0;
  const poll = setInterval(() => { tries += 1; if (read() || tries > 20) clearInterval(poll); }, 100);
}

export const NO_START_MS = 6000;
export const VOICES_WAIT_MS = 2000;
export const ONLINE_MAX = 140;

const busy = (): boolean => speechSynthesis.speaking || speechSynthesis.pending;

/** voiceFor picks the voiceURI for a language at the moment of speaking (settings may change between sentences) */
export function systemSpeech(voiceFor: (lang: Lang) => string | null, noStartMs = NO_START_MS): SpeechPort {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let watchdog: ReturnType<typeof setTimeout> | null = null;
  let keep: SpeechSynthesisUtterance | null = null; // a referenced utterance is never garbage collected before its end
  let justCancelled = false; // a real cancel() happened in this task
  const quiet = () => { if (watchdog) { clearTimeout(watchdog); watchdog = null; } };

  const now = (u: Utterance, done: () => void, fail: (error: string) => void) => {
    const utter = new SpeechSynthesisUtterance(u.text);
    const uri = voiceFor(u.lang);
    const voice = uri ? raw.find((v) => v.voiceURI === uri) : undefined;
    if (voice) { utter.voice = voice; utter.lang = voice.lang; } else utter.lang = u.lang === 'ru' ? 'ru-RU' : 'en-US';
    utter.rate = u.rate;
    let settled = false;
    const settle = (then: () => void) => { if (settled) return; settled = true; if (keep === utter) { quiet(); keep = null; } then(); };
    utter.onstart = () => {
      if (settled) { speechSynthesis.cancel(); return; } // started after the watchdog gave up: stop it, it has started
      if (keep === utter) quiet();
    };
    utter.onend = () => settle(done);
    utter.onerror = (e) => settle(() => fail(e.error || 'error'));
    keep = utter;
    watchdog = setTimeout(() => {
      watchdog = null;
      if (keep === utter) settle(() => fail('no-start'));
    }, noStartMs);
    speechSynthesis.speak(utter);
  };

  const one = (u: Utterance, done: () => void, fail: (error: string) => void) => {
    if (timer) { clearTimeout(timer); timer = null; }
    quiet();
    if (!speechSynthesis.getVoices().length) {
      // Chrome fills the list about a second after the page opens; a voice chosen in Settings applies only once it
      // is there, so the first sentence waits for it (VOICES_WAIT_MS at most, then the browser's default voice)
      let waited = 0;
      const later = () => {
        timer = null;
        if (readVoices() || waited >= VOICES_WAIT_MS) { now(u, done, fail); return; }
        waited += 100;
        timer = setTimeout(later, 100);
      };
      timer = setTimeout(later, 100);
      return;
    }
    if (!raw.length) readVoices();
    if (!justCancelled) { now(u, done, fail); return; }
    timer = setTimeout(() => { timer = null; now(u, done, fail); }, 0);
  };

  return {
    // an online voice (Chrome's Google voices) stops after about 15 s of one utterance without an end event, so a long
    // chunk goes to it in parts of ONLINE_MAX characters
    speak(u: Utterance, done, fail) {
      const uri = u.text.length > ONLINE_MAX ? voiceFor(u.lang) : null;
      const online = uri ? speechSynthesis.getVoices().find((v) => v.voiceURI === uri)?.localService === false : false;
      const parts = online ? toChunks(u.text, ONLINE_MAX) : [u.text];
      let i = 0;
      const step = () => one({ ...u, text: parts[i] ?? '' }, () => { i += 1; if (i < parts.length) step(); else done(); }, fail);
      step();
    },
    cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
      quiet();
      keep = null;
      if (!busy()) return;
      speechSynthesis.cancel();
      justCancelled = true;
      setTimeout(() => { justCancelled = false; }, 0);
    },
  };
}

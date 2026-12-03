/// <reference lib="esnext" />
// The browser's speechSynthesis as the player's SpeechPort (plan section 4.2). speak() after cancel() goes through
// setTimeout(0): Chrome drops an utterance queued in the same task as a cancel. Voices load asynchronously
// (voiceschanged, plus polling for 2 s where the event never fires)
import { createStore } from '../shared/store';
import type { Lang } from '../doc/model';
import type { SpeechPort, Utterance } from '../app/player';
import type { Voice } from '../app/voices';

export const speechSupported = (): boolean => typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';

/** The voices the browser offers, updated when they arrive */
export const voices = createStore<Voice[]>([]);
let raw: SpeechSynthesisVoice[] = [];

export function loadVoices(): void {
  if (!speechSupported()) return;
  const read = () => {
    raw = speechSynthesis.getVoices();
    voices.set(raw.map((v) => ({ voiceURI: v.voiceURI, name: v.name, lang: v.lang, localService: v.localService, default: v.default })));
    return raw.length > 0;
  };
  if (read()) return;
  speechSynthesis.addEventListener('voiceschanged', read);
  let tries = 0;
  const poll = setInterval(() => { tries += 1; if (read() || tries > 20) clearInterval(poll); }, 100);
}

/** voiceFor picks the voiceURI for a language at the moment of speaking (settings may change between sentences) */
export function systemSpeech(voiceFor: (lang: Lang) => string | null): SpeechPort {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    speak(u: Utterance, done, fail) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const utter = new SpeechSynthesisUtterance(u.text);
        const uri = voiceFor(u.lang);
        const voice = uri ? raw.find((v) => v.voiceURI === uri) : undefined;
        if (voice) { utter.voice = voice; utter.lang = voice.lang; } else utter.lang = u.lang === 'ru' ? 'ru-RU' : 'en-US';
        utter.rate = u.rate;
        utter.onend = () => done();
        utter.onerror = (e) => fail(e.error || 'error');
        speechSynthesis.speak(utter);
      }, 0);
    },
    cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
      speechSynthesis.cancel();
    },
  };
}

let unlocked = false;
/** iOS speaks only after a speak() inside a tap: the Play tap calls this before anything is deferred */
export function unlockSpeech(): void {
  if (unlocked || !speechSupported()) return;
  unlocked = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* nothing to unlock */ }
}

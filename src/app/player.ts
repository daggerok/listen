/// <reference lib="esnext" />
// The reading player over a speech port (plan section 4.1, 4.2): one utterance per chunk of a sentence. Pause is
// cancel + remember the sentence, resume speaks that sentence again: speechSynthesis.pause() and resume() are never
// used (unreliable with Chrome's Google voices and on Android). A generation counter drops the onend that cancel()
// fires for the utterance it stopped. Framework-free: the UI reads `state`, tests drive it with a fake port
import { createStore, type Store } from '../shared/store';
import type { Lang } from '../doc/model';
import { toChunks } from './chunks';
import type { Pos, Reading } from './reading';

export type Utterance = { text: string; lang: Lang; rate: number };
export type SpeechPort = {
  speak(u: Utterance, done: () => void, fail: (error: string) => void): void;
  cancel(): void;
};

export type Status = 'idle' | 'playing' | 'paused' | 'ended';
/** waiting: playing, but the sentence is not translated yet */
export type PlayerState = { status: Status; pos: Pos; error: string; waiting?: boolean };

export type Player = {
  state: Store<PlayerState>;
  play(): void;
  pause(): void;
  toggle(): void;
  seek(pos: Pos, andPlay?: boolean): void;
  next(): void;
  prev(): void;
  setRate(rate: number): void;
  refresh(): void; // voice or options changed: the current sentence starts again
  dispose(): void;
};

export function createPlayer(reading: Reading, speech: SpeechPort, start: Pos, rate: number): Player {
  const state = createStore<PlayerState>({ status: 'idle', pos: start, error: '' });
  let gen = 0;
  let currentRate = rate;
  const set = (p: Partial<PlayerState>) => state.set((s) => ({ ...s, ...p }));

  function speakFrom(pos: Pos) {
    gen += 1;
    const mine = gen;
    if (reading.isPending(pos.block)) {
      set({ waiting: true });
      reading.whenReady(pos.block).then(
        () => { if (mine === gen) { set({ waiting: false }); speakFrom(pos); } },
        (e: Error) => { if (mine === gen) { gen += 1; set({ status: 'paused', waiting: false, error: e.message || 'translate' }); } },
      );
      return;
    }
    if (state.get().waiting) set({ waiting: false });
    const lang = reading.langOf(pos.block);
    const chunks = toChunks(reading.spoken(pos));
    const say = (i: number) => {
      if (mine !== gen) return;
      if (i >= chunks.length) { advance(); return; }
      speech.speak({ text: chunks[i] ?? '', lang, rate: currentRate }, () => say(i + 1), (error) => {
        if (mine !== gen) return;
        // 'interrupted' and 'canceled' come from our own cancel(); anything else stops reading with a message
        if (error === 'interrupted' || error === 'canceled') return;
        gen += 1;
        set({ status: 'paused', error });
      });
    };
    say(0);
  }

  function advance() {
    const next = reading.next(state.get().pos);
    if (!next) { gen += 1; set({ status: 'ended' }); return; }
    set({ pos: next });
    speakFrom(next);
  }

  function stopSpeech() {
    gen += 1;
    speech.cancel();
    if (state.get().waiting) set({ waiting: false });
  }

  const player: Player = {
    state,
    play() {
      const s = state.get();
      const pos = s.status === 'ended' ? reading.start() ?? s.pos : s.pos;
      set({ status: 'playing', pos, error: '' });
      stopSpeech();
      speakFrom(pos);
    },
    pause() {
      if (state.get().status !== 'playing') return;
      stopSpeech();
      set({ status: 'paused' });
    },
    toggle() { if (state.get().status === 'playing') player.pause(); else player.play(); },
    seek(pos, andPlay) {
      const playing = andPlay ?? state.get().status === 'playing';
      stopSpeech();
      set({ pos, status: playing ? 'playing' : state.get().status === 'ended' ? 'paused' : state.get().status, error: '' });
      if (playing) speakFrom(pos);
    },
    next() { const n = reading.next(state.get().pos); if (n) player.seek(n); },
    prev() { const p = reading.prev(state.get().pos); if (p) player.seek(p); },
    setRate(r) { currentRate = r; player.refresh(); },
    refresh() { if (state.get().status === 'playing') { stopSpeech(); speakFrom(state.get().pos); } },
    dispose() { stopSpeech(); },
  };
  return player;
}

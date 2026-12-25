/// <reference types="bun" />
/// <reference lib="esnext" />
// The reading order and the player, driven by a fake speech port (no browser, nothing sounds)
import { expect, test } from 'bun:test';
import { fakeSpeech } from '../speech/fake-speech';
import type { Block, Chapter } from '../doc/model';
import { createPlayer } from './player';
import { blockAtPage, chapterOf, isFinished, Reading } from './reading';

const P = (text: string): Block => ({ kind: 'p', text });
const doc = (blocks: Block[], chapters: Chapter[] = []) => ({ title: 'T', lang: 'en' as const, blocks, chapters });

test('reading order: sentences, blocks, equations by the setting, skipped chapters jumped over', () => {
  const blocks: Block[] = [P('Front. Matter.'), { kind: 'h', text: 'One' }, P('A one. A two.'), { kind: 'equation', text: '1.1' }, P('Index entry.'), { kind: 'h', text: 'Two' }, P('B one.')];
  const chapters: Chapter[] = [
    { title: 'Front', start: 0, level: 1, skip: true }, { title: 'One', start: 1, level: 1, skip: false },
    { title: 'Index', start: 4, level: 1, skip: true }, { title: 'Two', start: 5, level: 1, skip: false },
  ];
  const r = new Reading(doc(blocks, chapters), { equations: 'say' });
  expect(r.start()).toEqual({ block: 1, sent: 0 });
  expect(chapterOf(chapters, 4)).toBe(2);
  const order: string[] = [];
  for (let p = r.start(); p; p = r.next(p)) order.push(r.spoken(p));
  expect(order).toEqual(['One', 'A one.', 'A two.', 'Equation 1.1.', 'Two', 'B one.']);
  r.setOptions({ equations: 'skip' });
  expect(r.next({ block: 2, sent: 1 })).toEqual({ block: 5, sent: 0 });
  // inside a skipped chapter the listener chose, it is read to its end
  expect(r.next({ block: 0, sent: 0 })).toEqual({ block: 0, sent: 1 });
  expect(r.prev({ block: 5, sent: 0 })).toEqual({ block: 4, sent: 0 });
  expect(r.progress({ block: 0, sent: 0 })).toBe(0);
  expect(r.progress({ block: 6, sent: 0 })).toBeGreaterThan(0.85);
  expect(r.secondsLeft({ block: 0, sent: 0 }, 1)).toBeCloseTo(r.secondsLeft({ block: 0, sent: 0 }, 2) * 2, 5);
});

test('chapter switches of the listener override the title rule; tables skipped unless switched on; chapter progress; page jump', () => {
  const blocks: Block[] = [
    { kind: 'h', text: 'Contents', page: 1 }, P('Listed.'), { kind: 'h', text: 'One', page: 2 }, P('A one. A two.'),
    { kind: 'table', text: 'Strike, Delta. 100, 0.5. 110, 0.3.', page: 3 }, P('After the table.'), { kind: 'h', text: 'Two', page: 5 }, P('B one.'),
  ];
  blocks[3] = { ...P('A one. A two.'), page: 2 };
  const chapters: Chapter[] = [{ title: 'Contents', start: 0, level: 1, skip: true }, { title: 'One', start: 2, level: 1, skip: false }, { title: 'Two', start: 6, level: 1, skip: false }];
  const r = new Reading(doc(blocks, chapters), { equations: 'say' });
  const order = () => { const out: string[] = []; for (let p = r.start(); p; p = r.next(p)) out.push(r.spoken(p)); return out; };
  expect(order()).toEqual(['One', 'A one.', 'A two.', 'After the table.', 'Two', 'B one.']);
  r.setOptions({ equations: 'say', tables: 'read', skips: { 0: false, 1: true } });
  expect([r.chapterSkipped(0), r.chapterSkipped(1), r.chapterSkipped(2)]).toEqual([false, true, false]);
  expect(order()).toEqual(['Contents', 'Listed.', 'Two', 'B one.']);
  r.setOptions({ equations: 'say', tables: 'read' });
  expect(order()).toContain('Strike, Delta.');
  expect(r.chapterProgress(1, { block: 0, sent: 0 })).toBe(0);
  expect(r.chapterProgress(1, { block: 7, sent: 0 })).toBe(1);
  const mid = r.chapterProgress(1, { block: 4, sent: 0 });
  expect(mid > 0.2 && mid < 0.6).toBe(true);
  expect([blockAtPage(blocks, 1), blockAtPage(blocks, 3), blockAtPage(blocks, 4), blockAtPage(blocks, 9)]).toEqual([0, 4, 6, -1]);
});

test('player: plays through, pause re-speaks the sentence, a stale end after cancel is ignored', () => {
  const s = fakeSpeech();
  const r = new Reading(doc([P('One. Two.'), P('Three.')]), { equations: 'say' });
  const p = createPlayer(r, s.port, { block: 0, sent: 0 }, 1);
  p.play();
  expect(s.texts()).toEqual(['One.']);
  s.finish();
  expect(p.state.get().pos).toEqual({ block: 0, sent: 1 });
  p.pause();
  expect(p.state.get().status).toBe('paused');
  s.finish(); // nothing current: a late end does nothing
  expect(p.state.get().pos).toEqual({ block: 0, sent: 1 });
  p.play();
  expect(s.texts()).toEqual(['One.', 'Two.', 'Two.']);
  s.finish();
  s.finish();
  expect(p.state.get().status).toBe('ended');
  expect(s.texts()).toEqual(['One.', 'Two.', 'Two.', 'Three.']);
  p.play(); // after the end, play starts again
  expect(p.state.get().pos).toEqual({ block: 0, sent: 0 });
});

test('player: seek, next and prev, rate, errors', () => {
  const s = fakeSpeech();
  const r = new Reading(doc([P('One. Two. Three.')]), { equations: 'say' });
  const p = createPlayer(r, s.port, { block: 0, sent: 0 }, 1);
  p.seek({ block: 0, sent: 2 }, true);
  expect(s.texts().pop()).toBe('Three.');
  p.prev();
  expect(s.texts().pop()).toBe('Two.');
  p.setRate(1.5);
  expect(s.spoken[s.spoken.length - 1]).toEqual({ text: 'Two.', lang: 'en', rate: 1.5 });
  s.error('synthesis-failed');
  expect(p.state.get()).toEqual({ status: 'paused', pos: { block: 0, sent: 1 }, error: 'synthesis-failed' });
  p.next();
  expect(p.state.get().pos).toEqual({ block: 0, sent: 2 });
  expect(s.busy()).toBe(false); // paused: next moves without speaking
});

test('player: a long sentence is spoken in chunks, each Russian block by the Russian voice', () => {
  const s = fakeSpeech();
  const long = 'word '.repeat(80).trim() + '.';
  const r = new Reading(doc([P(long), P('Это русский абзац внутри английского текста.')]), { equations: 'say' });
  const p = createPlayer(r, s.port, { block: 0, sent: 0 }, 1);
  p.play();
  let n = 0;
  while (s.busy() && n < 10) { s.finish(); n += 1; }
  expect(s.spoken.length).toBeGreaterThan(2);
  expect(s.spoken.slice(0, -1).every((u) => u.lang === 'en' && u.text.length <= 220)).toBe(true);
  expect(s.spoken[s.spoken.length - 1]?.lang).toBe('ru');
});

test('time left counts only what will be read; a finished text stays finished until the place moves', () => {
  const blocks: Block[] = [P('A one.'), P('Index entry, long long long.'), { kind: 'table', text: '1 2 3 4 5 6 7 8' }];
  const chapters: Chapter[] = [{ title: 'One', start: 0, level: 1, skip: false }, { title: 'Index', start: 1, level: 1, skip: true }];
  const r = new Reading(doc(blocks, chapters), { equations: 'say' });
  expect(r.secondsLeft({ block: 0, sent: 0 }, 1)).toBeCloseTo('A one.'.length / 15, 5);
  const last = { block: 2, sent: 0 };
  expect(isFinished(false, { pos: last, progress: 1 }, last)).toBe(true);
  expect(isFinished(false, { pos: last, progress: 1 }, { block: 0, sent: 0 })).toBe(false);
  expect(isFinished(false, { pos: last, progress: 0.7 }, last)).toBe(false);
});

/// <reference types="bun" />
/// <reference lib="esnext" />
// Translation while reading: a fake engine, a fake voice; the player waits for a block that is not translated yet
import { expect, test } from 'bun:test';
import { fakeSpeech } from '../speech/fake-speech';
import type { Block } from '../doc/model';
import { shownLang, type Pair } from '../engine/models';
import { createPlayer } from './player';
import { Reading } from './reading';
import { cleanTranslation, translatedReading, TranslationJob, type Texts, type TranslatePort } from './translation';

const P = (text: string): Block => ({ kind: 'p', text });
const blocks: Block[] = [{ kind: 'h', text: 'One' }, P('Hello there. How are you?'), { kind: 'equation', text: '1.1' }, P('Bye now.')];
const source = () => new Reading({ title: 'T', lang: 'en', blocks, chapters: [{ title: 'One', start: 0, level: 1, skip: false }] }, { equations: 'say' });
const opts = { equations: 'say' as const };
const tick = () => new Promise((r) => setTimeout(r, 0));

/** An engine that answers when told to: release() translates the oldest request ("RU:" + each sentence) */
function fakeEngine() {
  const asked: Array<{ pair: Pair; texts: string[]; ok: (t: string[]) => void; fail: (e: Error) => void }> = [];
  const port: TranslatePort = { translate: (pair, texts) => new Promise((ok, fail) => { asked.push({ pair, texts, ok, fail }); }) };
  return {
    port,
    asked,
    async release() { const a = asked.shift(); a?.ok(a.texts.map((x) => `RU:${x}`)); await tick(); await tick(); },
    async fail() { const a = asked.shift(); a?.fail(new Error('model failed')); await tick(); await tick(); },
  };
}

test('a translated document: done blocks carry their translation, the rest wait, equations never wait', () => {
  const texts: Texts = [null, 'Привет. Как дела?', null, null];
  const r = translatedReading(source().doc, 'en-ru', texts, opts);
  expect(r.doc.lang).toBe('ru');
  expect([0, 1, 2, 3].map((b) => r.isPending(b))).toEqual([true, false, false, true]);
  expect(r.sentences(1)).toEqual(['Привет.', 'Как дела?']);
  expect(r.sentences(0)).toEqual([]);
  // a pending block is still in the reading order: the player waits there instead of skipping it
  expect(r.next({ block: 2, sent: 0 })).toEqual({ block: 3, sent: 0 });
  expect(source().doc.blocks[1]?.text).toBe('Hello there. How are you?');
  expect(r.doc.chapters[0]?.title).toBe('One');
  r.fill(0, 'Первая');
  expect(r.doc.chapters[0]?.title).toBe('Первая');
  expect(source().doc.chapters[0]?.title).toBe('One');
});

test('the job translates sentence by sentence from the listener on, then from the start, and saves as it goes', async () => {
  const engine = fakeEngine();
  const saves: Texts[] = [];
  const target = translatedReading(source().doc, 'en-ru', [], opts);
  const job = new TranslationJob(source(), target, 'en-ru', [], engine.port, (t) => saves.push(t), 2);
  expect(job.state.get()).toMatchObject({ done: 0, all: 3 });
  job.start(1);
  await tick();
  expect(engine.asked[0]?.texts).toEqual(['Hello there.', 'How are you?']);
  await engine.release();
  expect(target.sentences(1)).toEqual(['RU:Hello there.', 'RU:How are you?']);
  expect(engine.asked[0]?.texts).toEqual(['Bye now.']);
  await engine.release();
  expect(saves.length).toBe(1);
  expect(engine.asked[0]?.texts).toEqual(['One']);
  await engine.release();
  expect(job.state.get()).toMatchObject({ done: 3, all: 3, running: false });
  expect(saves[saves.length - 1]).toEqual(['RU:One', 'RU:Hello there. RU:How are you?', null, 'RU:Bye now.']);
});

test('the player waits for a block being translated, the job goes where the player waits, reading goes on after it', async () => {
  const engine = fakeEngine();
  const target = translatedReading(source().doc, 'en-ru', [], opts);
  const job = new TranslationJob(source(), target, 'en-ru', [], engine.port, () => undefined);
  const voice = fakeSpeech();
  const player = createPlayer(target, voice.port, { block: 3, sent: 0 }, 1);
  job.start(0);
  player.play();
  expect(player.state.get()).toMatchObject({ status: 'playing', waiting: true });
  expect(voice.spoken.length).toBe(0);
  await engine.release(); // block 0 was asked first; the next request is the block the player waits for
  expect(engine.asked[0]?.texts).toEqual(['Bye now.']);
  await engine.release();
  expect(player.state.get().waiting).toBe(false);
  expect(voice.texts()).toEqual(['RU:Bye now.']);
  expect(voice.spoken[0]?.lang).toBe('ru');
  voice.finish();
  expect(player.state.get().status).toBe('ended');
  job.stop();
});

test('a failing engine stops the job and pauses the player with a message, the done part is saved', async () => {
  const engine = fakeEngine();
  const saves: Texts[] = [];
  const target = translatedReading(source().doc, 'en-ru', [], opts);
  const job = new TranslationJob(source(), target, 'en-ru', [], engine.port, (t) => saves.push(t));
  const player = createPlayer(target, fakeSpeech().port, { block: 1, sent: 0 }, 1);
  job.start(0);
  player.play();
  await engine.release();
  await engine.fail();
  expect(job.state.get()).toMatchObject({ running: false, error: 'model failed', done: 1 });
  expect(player.state.get()).toMatchObject({ status: 'paused', error: 'translate', waiting: false });
  expect(saves).toEqual([['RU:One', null, null, null]]);
});

test('stop hands back every kept text, the paragraphs of this session too, so new words keep the page translated', async () => {
  const engine = fakeEngine();
  const target = translatedReading(source().doc, 'en-ru', [null, 'RU:old'], opts);
  const job = new TranslationJob(source(), target, 'en-ru', [null, 'RU:old'], engine.port, () => undefined, 10, { keys: [null, 'k1'], keyOf: () => 'k0' });
  job.start(0);
  await engine.release();
  const kept = job.stop();
  expect(kept.v).toBe(2);
  expect(kept.texts.slice(0, 2)).toEqual(['RU:One', 'RU:old']);
  expect(kept.keys.slice(0, 2)).toEqual(['k0', 'k1']);
});

test('stop ends the run: a late answer changes nothing, start goes on where it left', async () => {
  const engine = fakeEngine();
  const target = translatedReading(source().doc, 'en-ru', [], opts);
  const job = new TranslationJob(source(), target, 'en-ru', [], engine.port, () => undefined);
  job.start(0);
  await tick();
  job.stop();
  await engine.release();
  expect(target.isPending(0)).toBe(true);
  job.start(0);
  await engine.release();
  expect(target.isPending(0)).toBe(false);
});

test('the language on the page: the text\'s own, the other one while the translation is read', () => {
  expect(shownLang('en-ru', false)).toBe('en');
  expect(shownLang('en-ru', true)).toBe('ru');
  expect(shownLang('ru-en', false)).toBe('ru');
  expect(shownLang('ru-en', true)).toBe('en');
});

test('cleanTranslation: HTML entities back to characters, quotes tidied, «ёлочки» in Russian', () => {
  expect(cleanTranslation('Формула &quot; Винер &quot; работает', 'ru')).toBe('Формула «Винер» работает');
  expect(cleanTranslation('The &quot; Wiener &quot; rule &amp; more', 'en')).toBe('The "Wiener" rule & more');
  expect(cleanTranslation('Дом &#171;Лес&#187;, кот&#x27;s &unknown; &#0;', 'ru')).toBe("Дом «Лес», кот's &unknown; &#0;");
  expect(cleanTranslation('Одна &quot; кавычка', 'ru')).toBe('Одна " кавычка');
  expect(cleanTranslation('Без изменений.', 'ru')).toBe('Без изменений.');
});

test('a kept translation with entities is shown clean', () => {
  const r = translatedReading(source().doc, 'en-ru', ['Правило &quot; Винер &quot;.'], opts);
  expect(r.doc.blocks[0]?.text).toBe('Правило «Винер».');
});

test('back into a paragraph not translated yet: its first sentence, never sentence -1', () => {
  const doc = { title: 'T', lang: 'en' as const, blocks: [{ kind: 'p' as const, text: 'One. Two.' }, { kind: 'p' as const, text: 'Three.' }], chapters: [] };
  const reading = translatedReading(doc, 'en-ru', [undefined, 'Три.'] as Texts, { equations: 'say' });
  expect(reading.prev({ block: 1, sent: 0 })).toEqual({ block: 0, sent: 0 });
});

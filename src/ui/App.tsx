/// <reference lib="esnext" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createStore } from '../shared/store';
import { themeIcon, type ThemeMode } from '../shared/theme';
import { LANG_FLAGS, lang as uiLang, setLang, t } from '../app/i18n';
import { carryOver, earlierCopy } from '../app/carry';
import { askToKeep } from '../app/db';
import { byteSize, currentId, docId, openedMeta, setCurrentId, validPos, type DocMeta } from '../app/library';
import { jumpTo, type Jump } from '../app/jumps';
import { browserChannel, onePlayer } from '../app/one-player';
import { createPlayer, type PlayerState } from '../app/player';
import { blockAtPage, chapterOf, isFinished, Reading, type Pos } from '../app/reading';
import { nextRate, readSettings, saveSettings, type Settings } from '../app/settings';
import { stepStates } from '../app/steps';
import { emptyStored, translatedReading, translationKey, TranslationJob, type JobState, type StoredTexts } from '../app/translation';
import { activeWords, clearBlocks, dropFix, dropSay, dropTerm, NO_WORDS, putFix, putSay, putTerm, staleBlocks, turnOnSets, withSet } from '../app/words/book-words';
import type { BookWords, SayRule, Term } from '../app/words/model';
import { sayWords } from '../app/words/say-words';
import { mergeWords, suggestSets } from '../app/words/words-file';
import { WORD_SETS } from '../app/words/sets/finance-options';
import { freeStandIns } from '../app/words/stand-ins';
import { applyFixes } from '../app/words/fixes';
import { protectKey, render, withTerms } from '../app/words/terms';
import { obeysAccent, pickVoice } from '../app/voices';
import { extractFile, extractPasted, type Labels } from '../doc';
import { ExtractError, type Extracted, type ExtractProblem, type Lang } from '../doc/model';
import { loadVoices, speechSupported, systemSpeech, voices as voicesStore } from '../speech/system';
import { keepAwake } from '../speech/wake-lock';
import { modelKept, modelProgress, workerTranslator } from '../engine/client';
import { pairFor } from '../engine/models';
import { ChapterList } from './ChapterList';
import { ChapterStrip } from './ChapterStrip';
import { ContentsPanel } from './ContentsPanel';
import { HelpPanel } from './HelpPanel';
import { Library } from './Library';
import { Notice } from './Notice';
import { OpenCard } from './OpenCard';
import { PlayerBar } from './PlayerBar';
import { Reader } from './Reader';
import { SettingsPanel } from './SettingsPanel';
import { SlidePanel } from './SlidePanel';
import { Steps } from './Steps';
import { problemText, speechErrorText } from './messages';
import { TextSize } from './TextSize';
import { TranslateBar } from './TranslateBar';
import { TranslateButton } from './TranslateButton';
import { TranslateNotice } from './TranslateNotice';
import { watchPagePanel } from '../app/scroll-fade';
import { usePanel } from './usePanel';
import { WordsChip } from './WordsChip';
import { WordsOffer } from './WordsOffer';
import { WordsPanel } from './WordsPanel';
import { useStore } from './useStore';
import { useLibrary } from './useLibrary';
import { useTheme } from './useTheme';
import { Logo } from './icons';

const storage = (): Storage | undefined => { try { return globalThis.localStorage; } catch { return undefined; } };
const idle = createStore<PlayerState>({ status: 'idle', pos: { block: 0, sent: 0 }, error: '' });
const noJob = createStore<JobState>({ done: 0, all: 0, error: '', running: false });
const labels = (): Labels => ({ front: t('Front matter'), part: (n) => (n === 0 ? t('Beginning') : t('Part {n}', { n })), pasted: t('Pasted text') });
const themeLabel = (m: ThemeMode, dark: boolean): string =>
  m === 'light' ? t('Light theme. Click: dark theme')
    : m === 'dark' ? t('Dark theme. Click: system theme')
      : dark ? t('System theme, now dark. Click: light theme') : t('System theme, now light. Click: light theme');
const readOptions = (s: Settings, skips: Record<number, boolean>, say?: (sentence: string, lang: Lang) => string) => ({ equations: s.equations, tables: s.skipTables ? 'skip' as const : 'read' as const, skips, say });
const SAMPLE: Record<Lang, string> = { en: 'This is how this voice sounds.', ru: 'Так звучит этот голос.', other: 'This is how this voice sounds.' };

export function App() {
  const language = useStore(uiLang);
  const theme = useTheme();
  const icon = themeIcon(theme.mode, theme.systemDark);
  const help = usePanel('help', () => false);
  const settingsPanel = usePanel('settings', () => false);
  const contents = usePanel('contents', () => false);
  const wordsPanel = usePanel('words', () => false);
  const lib = useLibrary();

  const [settings, setSettings] = useState<Settings>(() => readSettings(storage()));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const changeSettings = useCallback((p: Partial<Settings>) => {
    setSettings((s) => { const next = { ...s, ...p }; saveSettings(storage(), next); return next; });
  }, []);

  const voiceList = useStore(voicesStore);
  useEffect(() => { loadVoices(); }, []);
  const voiceFor = useCallback((l: Lang) => {
    const s = settingsRef.current;
    return pickVoice(voicesStore.get(), l, l === 'ru' ? s.voiceRu : s.voiceEn)?.voiceURI ?? null;
  }, []);
  const speech = useMemo(() => (speechSupported() ? systemSpeech(voiceFor) : null), [voiceFor]);
  // the book's words for the Russian voice ("Say as", rules, stress marks): read through a ref at the moment of speaking
  const sayRef = useRef<{ terms: Term[]; say: SayRule[]; accent: boolean }>({ terms: [], say: [], accent: false });
  const say = useCallback((line: string, l: Lang) => (l === 'ru' ? sayWords(line, sayRef.current.terms, sayRef.current.say, sayRef.current.accent) : line), []);
  const accent = settings.stressMarks || obeysAccent(pickVoice(voiceList, 'ru', settings.voiceRu));

  // the open document: its text and its library record (position and chapter switches; a ref, written per sentence)
  const [doc, setDoc] = useState<Extracted | null>(null);
  const metaRef = useRef<DocMeta | null>(null);
  const [skips, setSkips] = useState<Record<number, boolean>>({});
  const [view, setView] = useState<'home' | 'read'>('home');
  const moved = useRef(false); // the user picked a view or a text before the library finished loading
  const go = useCallback((v: 'home' | 'read') => { moved.current = true; setView(v); }, []);
  const [unsaved, setUnsaved] = useState(false);
  const [extracting, setExtracting] = useState<{ done: number; all: number; step?: 'text' | 'pictures' } | null>(null);
  const [problem, setProblem] = useState<ExtractProblem | null>(null);
  const [unread, setUnread] = useState(false); // a text of the library could not be read just now; it is still kept
  const [testError, setTestError] = useState('');
  const [started, setStarted] = useState(false);

  const original = useMemo(() => (doc ? new Reading(doc, readOptions(settingsRef.current, metaRef.current?.skips ?? {}, say)) : null), [doc]);

  // the machine translation (plan section 6): chosen per text, its texts come from the library, the job translates
  // the rest from where the listener is while it is read
  const pair = doc ? pairFor(doc.lang) : null;
  const [translated, setTranslated] = useState(false);
  const [asking, setAsking] = useState(false);
  const [texts, setTexts] = useState<{ key: string; stored: StoredTexts } | null>(null);
  // the book's words (src/app/words): its terms go into the translation through stand-ins, the kept text shows them
  const [words, setWords] = useState<BookWords>(NO_WORDS);
  const active = useMemo(() => activeWords(words, WORD_SETS, pair), [words, pair]);
  const termsRef = useRef(active.terms);
  termsRef.current = active.terms;
  sayRef.current = { terms: active.terms, say: active.say, accent };
  const pool = useMemo(() => (doc ? freeStandIns(doc.blocks.map((b) => b.text).join(' ')) : []), [doc]);
  const translator = useMemo(() => withTerms(workerTranslator, () => termsRef.current, pool), [pool]);
  // a kept text on its way to the page: the markers become the listener's words, then the fix list (by the English)
  const showText = useCallback((x: string, b: number) => applyFixes(render(x, active.terms), doc?.blocks[b]?.text ?? '', active.fixes), [active, doc]);
  const trKey = doc && pair && metaRef.current ? translationKey(metaRef.current.id, pair) : '';
  useEffect(() => {
    if (!translated || !trKey || texts?.key === trKey) return undefined;
    let live = true;
    const store = lib.store;
    void (store ? store.getTexts(trKey).catch(() => null) : Promise.resolve(null)).then((got) => { if (live) setTexts({ key: trKey, stored: got ?? emptyStored() }); });
    return () => { live = false; };
  }, [translated, trKey, texts, lib.store]);
  const trReading = useMemo(() => (translated && doc && pair && texts?.key === trKey
    ? translatedReading(doc, pair, texts.stored.texts, readOptions(settingsRef.current, metaRef.current?.skips ?? {}, say), showText) : null), [translated, doc, pair, texts, trKey, showText]);
  const job = useMemo(() => {
    if (!trReading || !original || !pair || !texts) return null;
    const key = texts.key;
    const store = lib.store;
    const blocks = original.doc.blocks;
    return new TranslationJob(original, trReading, pair, texts.stored.texts, translator, (all, keys) => { store?.putTexts(key, { v: 2, texts: all, keys }).catch(() => undefined); }, 10,
      { keys: texts.stored.keys, keyOf: (b) => protectKey(blocks[b]?.text ?? '', termsRef.current), show: showText });
  }, [trReading, original, pair, texts, lib.store, translator, showText]);
  // paragraphs kept with other terms than the book's words now: counted, translated again after Apply
  const stale = useMemo(() => (doc && texts && texts.key === trKey ? staleBlocks(doc.blocks, texts.stored, active.terms) : []), [doc, texts, trKey, active.terms]);
  const changeWords = useCallback((next: BookWords) => {
    const meta = metaRef.current;
    if (meta) { metaRef.current = { ...meta, words: next }; lib.store?.putMeta(metaRef.current).catch(() => undefined); }
    setWords(next);
    // the job writes what it has and hands over every kept text (this session's paragraphs too), so the page keeps
    // showing the translation, now with the new words, and a new job starts under them
    if (job && texts) setTexts({ key: texts.key, stored: job.stop() });
    else setTexts(null);
  }, [lib.store, job, texts]);
  // a ready set turns on by itself, once, for a book dense with its sign words (owner 2026-12-03: an options book was
  // translated "Длинный звонок" with the set off); a note says so and turns it off again
  const offer = useMemo(() => (doc ? suggestSets(doc.blocks, WORD_SETS, pair, words) : []), [doc, pair, words]);
  const [autoOn, setAutoOn] = useState<string[]>([]);
  useEffect(() => {
    if (!translated || !offer.length) return;
    changeWords(turnOnSets(words, offer));
    setAutoOn(offer);
  }, [translated, offer, words, changeWords]);
  const applyWords = useCallback(async () => {
    const store = lib.store;
    if (!doc || !trKey) return;
    const fresh = job ? job.stop() : (store ? await store.getTexts(trKey).catch(() => null) : null) ?? texts?.stored ?? emptyStored();
    const next = clearBlocks(fresh, staleBlocks(doc.blocks, fresh, termsRef.current));
    await store?.putTexts(trKey, next).catch(() => undefined);
    setTexts({ key: trKey, stored: next });
  }, [lib.store, doc, trKey, job, texts]);
  // Translate again: the job stops (its last texts are written first), the kept translation is emptied, a new job
  // starts from the place being read
  const translateAgain = useCallback(() => {
    if (!trKey) return;
    job?.stop();
    const store = lib.store;
    void (store ? store.putTexts(trKey, emptyStored()).catch(() => undefined) : Promise.resolve()).then(() => setTexts({ key: trKey, stored: emptyStored() }));
  }, [job, trKey, lib.store]);
  const jobStore = useStore(job?.state ?? noJob);
  const jobState = job ? jobStore : null;
  const model = useStore(modelProgress);
  const reading = translated ? trReading ?? original : original;

  // options go in during render (not in an effect), so the Contents switches and the progress drawn in this same
  // render already see a skip switched a moment ago; setOptions is idempotent
  useMemo(() => { original?.setOptions(readOptions(settings, skips, say)); trReading?.setOptions(readOptions(settings, skips, say)); }, [original, trReading, settings, skips, say]);

  const player = useMemo(() => {
    if (!reading || !speech || (translated && !trReading)) return null;
    const start = validPos(metaRef.current?.pos, reading.doc.blocks.length) ?? reading.start() ?? { block: 0, sent: 0 };
    return createPlayer(reading, speech, start, settingsRef.current.rate);
  }, [reading, speech, translated, trReading]);
  useEffect(() => () => player?.dispose(), [player]);
  const ps = useStore(player?.state ?? idle);
  // the job runs while the translation is open, from the sentence being read; after an error it starts again only when
  // the player waits for a paragraph, never by itself while the done ones are read
  const posRef = useRef(ps.pos);
  posRef.current = ps.pos;
  useEffect(() => {
    if (!job) return undefined;
    job.start(posRef.current.block);
    return () => { job.stop(); };
  }, [job]);
  useEffect(() => {
    if (job && ps.status === 'playing' && !jobState?.running && jobState && jobState.done < jobState.all && (!jobState.error || ps.waiting)) job.start(ps.pos.block);
  }, [job, jobState, ps.status, ps.pos.block, ps.waiting]);

  // the place in the document goes into its library record on every sentence
  useEffect(() => {
    const meta = metaRef.current;
    if (!player || !reading || !meta) return;
    const next: DocMeta = { ...meta, pos: ps.pos, progress: isFinished(ps.status === 'ended', meta, ps.pos) ? 1 : reading.progress(ps.pos) };
    if (translated) next.translated = true; else delete next.translated;
    metaRef.current = next;
    lib.store?.putMeta(next).catch(() => undefined);
  }, [player, reading, translated, ps.pos, ps.status, lib.store]);
  useEffect(() => { if (ps.status === 'playing') setStarted(true); }, [ps.status]);
  // one tab reads at a time: starting here pauses Listen in the other tabs, starting there pauses this one
  const tabs = useMemo(() => onePlayer(browserChannel(), () => player?.pause()), [player]);
  useEffect(() => () => tabs.close(), [tabs]);
  useEffect(() => { if (ps.status === 'playing') tabs.started(); }, [ps.status, tabs]);
  useEffect(() => { keepAwake(settings.keepAwake && ps.status === 'playing'); }, [settings.keepAwake, ps.status]);
  useEffect(() => { player?.setRate(settings.rate); }, [player, settings.rate]);
  useEffect(() => { player?.refresh(); }, [player, settings.voiceEn, settings.voiceRu]);

  // the chapter on screen follows the reading until the user picks another one
  const playingChapter = reading ? Math.max(0, chapterOf(reading.doc.chapters, ps.pos.block)) : 0;
  const [viewChapter, setViewChapter] = useState(playingChapter);
  useEffect(() => { setViewChapter(playingChapter); }, [playingChapter]);
  const [follow, setFollow] = useState(true);
  const scrolledAt = useRef(0);
  useEffect(() => {
    if (ps.status !== 'playing') return undefined;
    const id = setInterval(() => setFollow(Date.now() - scrolledAt.current > 5000), 1000);
    return () => clearInterval(id);
  }, [ps.status]);

  const show = useCallback((d: Extracted, meta: DocMeta) => {
    player?.dispose();
    metaRef.current = meta;
    setSkips(meta.skips);
    setWords(meta.words ?? NO_WORDS);
    setAutoOn([]);
    // the translation opens again only when its model is still in this browser, else it asks before downloading
    setTranslated(false);
    setAsking(false);
    const p = meta.translated ? pairFor(d.lang) : null;
    if (p) void modelKept(p).then((kept) => { if (metaRef.current?.id !== meta.id) return; if (kept) setTranslated(true); else setAsking(true); });
    setTexts(null);
    setDoc(d);
    setStarted(false);
    setProblem(null);
    setUnread(false);
    setView('read');
    setCurrentId(storage(), meta.id);
  }, [player]);

  // a new file or text: into the library (the same text again keeps its place), then on screen
  // a PDF stored before the text rules changed gets a new id: its earlier copy hands over place and translations
  // (src/app/carry.ts) and goes away once the new copy is stored
  const opened = useCallback(async (d: Extracted) => {
    moved.current = true;
    const id = docId(d);
    const first = lib.list.length === 0;
    const store = lib.store;
    // the open text has a newer record than the list, which is read only now and then
    const same = metaRef.current?.id === id ? metaRef.current : lib.list.find((m) => m.id === id);
    const prev = same || !store ? undefined : earlierCopy(lib.list, d, id);
    const carried = prev && store ? await carryOver(store, prev, d, id).catch(() => null) : null;
    const meta = openedMeta(same ?? carried ?? undefined, d, id, byteSize(d), Date.now());
    show(d, meta);
    if (!store) { setUnsaved(true); return; }
    void store.put(meta, d).then(async () => {
      setUnsaved(false);
      if (carried) await store.remove(carried.id).catch(() => undefined);
      if (first) void askToKeep();
      return lib.refresh();
    }, () => setUnsaved(true));
  }, [lib, show]);

  const openStored = useCallback(async (m: DocMeta) => {
    const store = lib.store;
    if (!store) return;
    setUnread(false);
    let d: Extracted | null;
    // a failed read says nothing about the text: only a record whose text is really gone leaves the list
    try { d = await store.getDoc(m.id); } catch { setUnread(true); return; }
    if (!d) { await store.remove(m.id).catch(() => undefined); void lib.refresh(); return; }
    const meta = { ...m, openedAt: Date.now() };
    setUnsaved(false);
    show(d, meta);
    store.putMeta(meta).catch(() => undefined);
  }, [lib, show]);

  // a text of the library: the one already open only comes back on screen (its player and place are alive)
  const continueWith = useCallback((m: DocMeta) => {
    if (doc && metaRef.current?.id === m.id) { setView('read'); return; }
    void openStored(m);
  }, [doc, openStored]);

  // the open text closes before it is deleted: its translation job writes its last paragraphs when it stops, and
  // written after the delete they would stay in the browser for good
  const remove = useCallback(async (m: DocMeta) => {
    if (metaRef.current?.id === m.id) {
      job?.stop();
      player?.dispose();
      metaRef.current = null;
      setDoc(null);
      setCurrentId(storage(), null);
      setView('home');
    }
    await lib.store?.remove(m.id).catch(() => undefined);
    void lib.refresh();
  }, [lib, player, job]);

  // first run: the document open last time opens again
  // (not when the user already went somewhere while the library was loading)
  const booted = useRef(false);
  useEffect(() => {
    if (!lib.ready || booted.current) return;
    booted.current = true;
    if (moved.current) return;
    const id = currentId(storage());
    const m = lib.list.find((x) => x.id === id);
    if (m) void openStored(m);
  }, [lib.ready, lib.list, openStored]);
  const refreshLibrary = lib.refresh;
  useEffect(() => { if (view === 'home') void refreshLibrary(); }, [view, refreshLibrary]);
  // the library starts at the top: the reader's scroll would leave it above the window
  useEffect(() => { if (view === 'home') globalThis.scrollTo?.(0, 0); }, [view]);

  const setSkip = useCallback((c: number, skip: boolean) => {
    const meta = metaRef.current;
    if (!meta) return;
    const next = { ...meta.skips, [c]: skip };
    metaRef.current = { ...meta, skips: next };
    setSkips(next);
    lib.store?.putMeta(metaRef.current).catch(() => undefined);
  }, [lib.store]);

  const openFile = useCallback(async (f: File) => {
    setProblem(null);
    setUnread(false);
    setExtracting({ done: 0, all: 0 });
    try {
      await opened(await extractFile(f, labels(), (done, all, step) => setExtracting({ done, all, step })));
    } catch (e) {
      setProblem(e instanceof ExtractError ? e.problem : 'broken');
    } finally {
      setExtracting(null);
    }
  }, [opened]);

  const openText = useCallback((text: string) => {
    try { void opened(extractPasted(text, labels())); } catch (e) { setProblem(e instanceof ExtractError ? e.problem : 'empty'); }
  }, [opened]);

  // a file dropped anywhere on the page opens it
  useEffect(() => {
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.indexOf('Files') !== -1) e.preventDefault(); };
    const drop = (e: DragEvent) => { const f = e.dataTransfer?.files?.[0]; if (f) { e.preventDefault(); void openFile(f); } };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('drop', drop); };
  }, [openFile]);

  const toggle = useCallback(() => { setTestError(''); player?.toggle(); }, [player]);
  // every move of the listener's own (a tapped sentence, a jump) shows the chapter it lands in and follows it again
  const seekTo = useCallback((pos: Pos, play?: boolean) => {
    if (!player || !reading) return;
    setTestError('');
    setFollow(true);
    scrolledAt.current = 0;
    setViewChapter(Math.max(0, chapterOf(reading.doc.chapters, pos.block)));
    player.seek(pos, play);
  }, [player, reading]);
  const pick = useCallback((pos: Pos) => seekTo(pos, true), [seekTo]);
  // a paragraph or a chapter back or forward (app/jumps); like the sentence buttons it keeps playing or stays paused
  const jump = useCallback((j: Jump) => {
    const p = reading ? jumpTo(reading, posRef.current, j) : null;
    if (p) seekTo(p);
  }, [reading, seekTo]);
  // another chapter on screen (the sidebar, the strip, Contents): from its top, the reading itself stays where it is
  const showChapter = useCallback((c: number) => { setViewChapter(c); setView('read'); globalThis.scrollTo?.(0, 0); }, []);

  // in the library the player stays for a text that is being read, so it can be paused there
  const listening = !!player && (view === 'read' || started);
  // Space plays and pauses, the arrows go one sentence back or forward, with Shift one paragraph; never while typing
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!player || !listening || e.metaKey || e.ctrlKey || e.altKey || (el && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName))) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); return; }
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const forward = e.key === 'ArrowRight';
      if (e.shiftKey) jump(forward ? 'paragraph-next' : 'paragraph-back'); else if (forward) player.next(); else player.prev();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [player, listening, toggle, jump]);

  // a sample of a voice (⚙️) or of the book's words (▶ in 📖 Words): the reading pauses, the sample is said once
  const sample = (text: string, l: Lang) => {
    if (!speech) return;
    player?.pause();
    speech.cancel();
    tabs.started();
    setTestError('');
    speech.speak({ text, lang: l, rate: settings.rate }, () => undefined, (error) => {
      if (error !== 'interrupted' && error !== 'canceled') setTestError(error);
    });
  };
  const test = (l: Lang) => sample(SAMPLE[l], l);

  // original or translation: the same paragraph in the other one, from its first sentence
  const chooseText = useCallback((tr: boolean) => {
    setAsking(false);
    if (tr === translated) return;
    const meta = metaRef.current;
    const p = pairFor(doc?.lang ?? 'other');
    if (!meta || !p) return;
    const flip = () => {
      player?.dispose();
      const next: DocMeta = { ...meta, pos: { block: ps.pos.block, sent: 0 } };
      if (tr) next.translated = true; else delete next.translated;
      metaRef.current = next;
      lib.store?.putMeta(next).catch(() => undefined);
      setTranslated(tr);
    };
    if (!tr) { flip(); return; }
    void modelKept(p).then((kept) => { if (kept) flip(); else setAsking(true); });
  }, [translated, doc, player, ps.pos.block, lib.store]);
  const download = useCallback(() => {
    const meta = metaRef.current;
    setAsking(false);
    if (!meta) return;
    player?.dispose();
    const next: DocMeta = { ...meta, pos: { block: ps.pos.block, sent: 0 }, translated: true };
    metaRef.current = next;
    lib.store?.putMeta(next).catch(() => undefined);
    setTranslated(true);
  }, [player, ps.pos.block, lib.store]);

  const voiceError = ps.error || testError;
  const goPage = (page: number) => {
    if (!reading || !player) return;
    const b = blockAtPage(reading.doc.blocks, page);
    const p = b < 0 ? null : reading.firstFrom(b);
    if (!p) return;
    seekTo(p);
    contents.hide();
  };

  const steps = stepStates({ hasDoc: !!doc, extracting, failed: !!problem, playing: ps.status === 'playing', started });
  const chapters = reading?.doc.chapters ?? [];
  const reader = reading && view === 'read';
  const finished = !!metaRef.current && isFinished(ps.status === 'ended', metaRef.current, ps.pos);

  const alone = chapters.length < 2; // nothing to list: no sidebar, no strip
  const viewTitle = chapters[viewChapter]?.title ?? '';
  const libraryLabel = t('Library: your texts, open a file or paste text');

  return (
    <div className={`flex min-h-dvh flex-col ${reading && listening ? 'pb-44 sm:pb-36' : 'pb-8'}`}>
      <header ref={watchPagePanel} data-page-fade className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="flex w-full items-center px-2 py-2 sm:gap-1 sm:px-6">
          <button type="button" className="mr-auto flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-xl text-xl font-bold tracking-tight sm:px-1" aria-label="Listen"
            onClick={(e) => { e.currentTarget.blur(); go(doc ? 'read' : 'home'); }}>
            <Logo /><span className="hidden min-[26rem]:inline">Listen</span>
          </button>
          <button type="button" className={`tb ${view === 'home' ? 'on' : ''}`} title={libraryLabel} aria-label={libraryLabel}
            onClick={(e) => { e.currentTarget.blur(); go('home'); }} data-open-button>📚</button>
          {reading && (
            <button type="button" className={`tb ${contents.open ? 'on' : ''}`} title={t('Contents')} aria-label={t('Contents')} aria-expanded={contents.open} aria-controls="contents-wrap" onClick={contents.toggle}>📑</button>
          )}
          {reader && pair && <TranslateButton pair={pair} translated={translated} asking={asking} onChoose={chooseText} />}
          <button type="button" className={`tb ${help.open ? 'on' : ''}`} title={t('Help')} aria-label={t('Help')} aria-expanded={help.open} aria-controls="help-wrap" onClick={help.toggle}>❓</button>
          <button type="button" className={`tb ${settingsPanel.open ? 'on' : ''}`} title={t('Settings')} aria-label={t('Settings')} aria-expanded={settingsPanel.open} aria-controls="settings-wrap" onClick={settingsPanel.toggle}>⚙️</button>
          <button type="button" className="tb" data-lang-button={language} onClick={() => setLang(language === 'en' ? 'ru' : 'en')}
            title={t('Language: English (click for Russian)')} aria-label={t('Language: English (click for Russian)')}>
            <span aria-hidden="true">{LANG_FLAGS[language]}</span><span className="tb-badge uppercase">{language}</span>
          </button>
          <button type="button" className="tb sun" onClick={theme.cycle} title={themeLabel(theme.mode, theme.systemDark)} aria-label={themeLabel(theme.mode, theme.systemDark)} data-theme-button={theme.mode}>
            {icon.icon}{icon.auto && <span className="tb-badge" data-auto aria-hidden="true">A</span>}
          </button>
        </div>
        {reader && !alone && (
          <ChapterStrip title={viewTitle} index={viewChapter} count={chapters.length} open={contents.open}
            onPrev={() => showChapter(viewChapter - 1)} onNext={() => showChapter(viewChapter + 1)} onOpen={contents.toggle} />
        )}
        {/* what slides down lives inside the sticky header, so it opens under the toolbar wherever the page is scrolled;
            like the reader and the player it spans the window (owner: "lets use full width") */}
        <div className="w-full px-2 sm:px-5">
          {reader && pair && <TranslateNotice pair={pair} asking={asking} model={translated ? model : null} onDownload={download} onCancel={() => setAsking(false)} />}
          {reading && (
            <SlidePanel id="contents-wrap" open={contents.open} title={`📑 ${t('Contents')}`} onClose={contents.hide}>
              <ContentsPanel reading={reading} pos={ps.pos} current={viewChapter} onSkip={setSkip} onPage={goPage}
                onGo={(c) => { showChapter(c); contents.hide(); }} />
            </SlidePanel>
          )}
          {reader && pair && (
            <SlidePanel id="words-wrap" open={wordsPanel.open} title={`📖 ${t('Words')}`} onClose={wordsPanel.hide}>
              <WordsPanel sets={WORD_SETS} words={words} english={pair === 'en-ru'} stale={stale.length}
                onSet={(id, on) => changeWords(withSet(words, id, on))} onApply={() => { void applyWords(); }}
                onTerm={(term, was) => changeWords(putTerm(words, term, was))} onDropTerm={(en) => changeWords(dropTerm(words, en))}
                onFix={(fix, at) => changeWords(putFix(words, fix, at))} onDropFix={(at) => changeWords(dropFix(words, at))}
                onSay={(rule, at) => changeWords(putSay(words, rule, at))} onDropSay={(at) => changeWords(dropSay(words, at))}
                accent={accent} stressMarks={settings.stressMarks} onStressMarks={(stressMarks) => changeSettings({ stressMarks })}
                onTry={speech ? (text) => sample(text, 'ru') : null} onLoad={(loaded) => changeWords(mergeWords(words, loaded))} />
            </SlidePanel>
          )}
          <SlidePanel id="help-wrap" open={help.open} title={`❓ ${t('How to use')}`} onClose={help.hide}><HelpPanel /></SlidePanel>
          <SlidePanel id="settings-wrap" open={settingsPanel.open} title={`⚙️ ${t('Settings')}`} onClose={settingsPanel.hide}>
            <SettingsPanel settings={settings} voices={voiceList} onChange={changeSettings} onTest={test}
              onWords={reader && pair === 'en-ru' ? () => { settingsPanel.hide(); wordsPanel.show(); } : undefined} />
          </SlidePanel>
        </div>
      </header>

      <main className="flex w-full flex-1 flex-col gap-4 px-3 py-5 sm:px-6 sm:py-8">
        {!speechSupported() && <Notice tone="bad">{t('This browser cannot read aloud. Try Chrome, Safari, Edge or Firefox.')}</Notice>}
        {problem && <Notice tone="warn" alert>{problemText(problem)}</Notice>}
        {unread && <Notice tone="bad" alert data-unread>{t('This text could not be opened just now. It is still in your library: reload the page and try again.')}</Notice>}
        {extracting && (
          <p className="text-sm text-dim" role="status">
            {!extracting.all ? t('Opening the file') : extracting.step === 'pictures' ? t('Cutting out pictures: page {n} of {m} with pictures', { n: extracting.done, m: extracting.all }) : t('Reading page {n} of {m}', { n: extracting.done, m: extracting.all })}
          </p>
        )}
        {unsaved && view === 'read' && <Notice tone="warn">{t('This text could not be kept in this browser (no space left); it stays open until the page is closed.')}</Notice>}
        {lib.blocked && <Notice tone="warn" alert data-db-blocked>{t('Listen is still open in another tab with an older version. Close that tab or reload it, and this page goes on by itself.')}</Notice>}
        {lib.slow && <Notice tone="warn" alert data-db-slow>{t('Your texts are taking long to open. Close the other Listen tabs and windows (⌘⇧A finds them), then reload this page. Nothing is lost.')}</Notice>}
        {lib.replaced && <Notice tone="warn" alert data-db-replaced>{t('Listen was updated in another tab. Reload this page to keep saving your place.')}</Notice>}
        {voiceError && <Notice tone="bad" alert>{speechErrorText(voiceError)}</Notice>}

        {lib.ready && (view === 'home' || !reading) && (
          <>
            {(extracting || problem) && <Steps steps={steps} />}
            {lib.list.length > 0 && <Library list={lib.list} info={lib.info} lasting={lib.lasting} current={metaRef.current?.id ?? null} onOpen={continueWith} onDelete={(m) => { void remove(m); }} onFreed={() => { void lib.refresh(); }} />}
            <OpenCard onFile={(f) => { void openFile(f); }} onText={openText} busy={!!extracting} compact={lib.list.length > 0} />
          </>
        )}

        {reading && view === 'read' && (
          <div className={alone ? '' : 'lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8'}>
            {!alone && (
              <nav className="sticky top-24 hidden max-h-[calc(100dvh-15rem)] flex-col gap-2 self-start lg:flex" aria-label={t('Contents')} data-toc>
                <h2 className="px-3 text-xs font-bold uppercase tracking-widest text-dim">{t('Contents')}</h2>
                <ChapterList side reading={reading} pos={ps.pos} current={viewChapter} onGo={showChapter} />
              </nav>
            )}
            <div className="flex w-full min-w-0 flex-col gap-5">
              <div className="flex w-full flex-col gap-4">
                <Steps steps={steps} />
                <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl" lang={reading.doc.lang === 'other' ? undefined : reading.doc.lang}>{reading.doc.title}</h1>
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  {pair && (
                    <div className="flex min-w-0 flex-col gap-2">
                      <TranslateBar pair={pair} translated={translated} asking={asking} downloading={!!model} job={jobState} onChoose={chooseText} onAgain={translateAgain} />
                      {pair === 'en-ru' && <div><WordsChip count={active.terms.length} stale={stale.length} open={wordsPanel.open} onOpen={wordsPanel.toggle} /></div>}
                      {translated && autoOn.length > 0 && <WordsOffer sets={WORD_SETS.filter((s) => autoOn.indexOf(s.id) >= 0)} onOk={() => setAutoOn([])}
                        onOff={() => { changeWords(autoOn.reduce((w, id) => withSet(w, id, false), words)); setAutoOn([]); }} />}
                    </div>
                  )}
                  <span className="ml-auto flex min-h-13 items-center"><TextSize value={settings.textSize} onChange={(textSize) => changeSettings({ textSize })} /></span>
                </div>
                {viewChapter !== playingChapter && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn sm" onClick={() => showChapter(playingChapter)}>↩ {t('Back to the sentence being read')}</button>
                    <button type="button" className="btn sm primary" onClick={() => { const p = reading.firstFrom(chapters[viewChapter]?.start ?? 0); if (p) pick(p); }}>▶ {t('Read this chapter')}</button>
                  </div>
                )}
              </div>
              <Reader reading={reading} version={jobState?.done ?? 0} chapter={viewChapter} pos={ps.pos} follow={follow && viewChapter === playingChapter} onPick={pick} textSize={settings.textSize}
                onUserScroll={() => { scrolledAt.current = Date.now(); setFollow(false); }} />
            </div>
          </div>
        )}
      </main>

      {reading && player && listening && (
        <PlayerBar status={ps.status} rate={settings.rate} chapterTitle={chapters[playingChapter]?.title ?? reading.doc.title}
          waiting={!!ps.waiting} progress={finished ? 1 : reading.progress(ps.pos)} secondsLeft={finished ? 0 : reading.secondsLeft(ps.pos, settings.rate)}
          onToggle={toggle} onPrev={() => player.prev()} onNext={() => player.next()} onJump={jump} onRate={() => changeSettings({ rate: nextRate(settings.rate) })} />
      )}
    </div>
  );
}

/// <reference lib="esnext" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createStore } from '../shared/store';
import { themeIcon, type ThemeMode } from '../shared/theme';
import { LANG_FLAGS, lang as uiLang, setLang, t } from '../app/i18n';
import { forget, loadDoc, loadPos, saveDoc, savePos } from '../app/last';
import { createPlayer, type PlayerState } from '../app/player';
import { chapterOf, Reading, type Pos } from '../app/reading';
import { nextRate, readSettings, saveSettings, type Settings } from '../app/settings';
import { stepStates } from '../app/steps';
import { pickVoice } from '../app/voices';
import { extractFile, extractPasted, type Labels } from '../doc';
import { ExtractError, type Extracted, type ExtractProblem, type Lang } from '../doc/model';
import { loadVoices, speechSupported, systemSpeech, voices as voicesStore } from '../speech/system';
import { keepAwake } from '../speech/wake-lock';
import { HelpPanel } from './HelpPanel';
import { OpenCard } from './OpenCard';
import { PlayerBar } from './PlayerBar';
import { Reader } from './Reader';
import { SettingsPanel } from './SettingsPanel';
import { SlidePanel } from './SlidePanel';
import { Steps } from './Steps';
import { problemText, speechErrorText } from './messages';
import { TextSize } from './TextSize';
import { usePanel } from './usePanel';
import { useStore } from './useStore';
import { useTheme } from './useTheme';

const storage = (): Storage | undefined => { try { return globalThis.localStorage; } catch { return undefined; } };
const idle = createStore<PlayerState>({ status: 'idle', pos: { block: 0, sent: 0 }, error: '' });
const labels = (): Labels => ({ front: t('Front matter'), part: (n) => (n === 0 ? t('Beginning') : t('Part {n}', { n })), pasted: t('Pasted text') });
const themeLabel = (m: ThemeMode, dark: boolean): string =>
  m === 'light' ? t('Light theme. Click: dark theme')
    : m === 'dark' ? t('Dark theme. Click: system theme')
      : dark ? t('System theme, now dark. Click: light theme') : t('System theme, now light. Click: light theme');
const SAMPLE: Record<Lang, string> = { en: 'This is how this voice sounds.', ru: 'Так звучит этот голос.', other: 'This is how this voice sounds.' };

export function App() {
  const language = useStore(uiLang);
  const theme = useTheme();
  const icon = themeIcon(theme.mode, theme.systemDark);
  const help = usePanel('help', () => false);
  const settingsPanel = usePanel('settings', () => false);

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

  const [doc, setDoc] = useState<Extracted | null>(() => loadDoc(storage()));
  const [view, setView] = useState<'open' | 'read'>(() => (doc ? 'read' : 'open'));
  const [extracting, setExtracting] = useState<{ done: number; all: number } | null>(null);
  const [problem, setProblem] = useState<ExtractProblem | null>(null);
  const [testError, setTestError] = useState('');
  const [started, setStarted] = useState(false);

  const reading = useMemo(() => (doc ? new Reading(doc, { equations: settingsRef.current.equations }) : null), [doc]);
  useEffect(() => { reading?.setOptions({ equations: settings.equations }); }, [reading, settings.equations]);

  const player = useMemo(() => {
    if (!reading || !speech) return null;
    const start = loadPos(storage(), reading.doc.blocks.length) ?? reading.start() ?? { block: 0, sent: 0 };
    return createPlayer(reading, speech, start, settingsRef.current.rate);
  }, [reading, speech]);
  useEffect(() => () => player?.dispose(), [player]);
  const ps = useStore(player?.state ?? idle);

  useEffect(() => { if (player) savePos(storage(), ps.pos); }, [player, ps.pos]);
  useEffect(() => { if (ps.status === 'playing') setStarted(true); }, [ps.status]);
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

  const opened = useCallback((d: Extracted) => {
    player?.dispose();
    if (!saveDoc(storage(), d)) forget(storage());
    setDoc(d);
    setStarted(false);
    setProblem(null);
    setView('read');
  }, [player]);

  const openFile = useCallback(async (f: File) => {
    setProblem(null);
    setExtracting({ done: 0, all: 0 });
    try {
      opened(await extractFile(f, labels(), (done, all) => setExtracting({ done, all })));
    } catch (e) {
      setProblem(e instanceof ExtractError ? e.problem : 'broken');
    } finally {
      setExtracting(null);
    }
  }, [opened]);

  const openText = useCallback((text: string) => {
    try { opened(extractPasted(text, labels())); } catch (e) { setProblem(e instanceof ExtractError ? e.problem : 'empty'); }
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
  const pick = useCallback((pos: Pos) => { setTestError(''); setFollow(true); scrolledAt.current = 0; player?.seek(pos, true); }, [player]);

  // Space plays and pauses, the arrows go one sentence back or forward; never while typing
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!player || view !== 'read' || e.metaKey || e.ctrlKey || e.altKey || (el && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName))) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight') { e.preventDefault(); player.next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); player.prev(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [player, view, toggle]);

  const test = (l: Lang) => {
    if (!speech) return;
    player?.pause();
    speech.cancel();
    setTestError('');
    speech.speak({ text: SAMPLE[l], lang: l, rate: settings.rate }, () => undefined, (error) => {
      if (error !== 'interrupted' && error !== 'canceled') setTestError(error);
    });
  };

  const voiceError = ps.error || testError;
  const steps = stepStates({ hasDoc: !!doc, extracting, failed: !!problem, playing: ps.status === 'playing', started });
  const chapters = reading?.doc.chapters ?? [];
  const reader = reading && view === 'read';

  return (
    <div className={`flex min-h-dvh flex-col ${reader ? 'pb-32 sm:pb-24' : ''}`}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-50/95 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <div className="flex w-full items-center gap-1 px-3 py-2 sm:px-6">
          <button type="button" className="mr-auto flex items-center gap-2 rounded-lg px-1 text-lg font-bold" onClick={() => setView(doc ? 'read' : 'open')}>
            <span aria-hidden="true">🎧</span> Listen
          </button>
          <button type="button" className={`tb ${view === 'open' ? 'on' : ''}`} title={t('Open another file or text')} aria-label={t('Open another file or text')} onClick={() => setView('open')} data-open-button>📂</button>
          <button type="button" className={`tb ${help.open ? 'on' : ''}`} title={t('Help')} aria-label={t('Help')} aria-expanded={help.open} aria-controls="help-wrap" onClick={help.toggle}>❓</button>
          <button type="button" className={`tb ${settingsPanel.open ? 'on' : ''}`} title={t('Settings')} aria-label={t('Settings')} aria-expanded={settingsPanel.open} aria-controls="settings-wrap" onClick={settingsPanel.toggle}>⚙️</button>
          <button type="button" className="tb" data-lang-button={language} onClick={() => setLang(language === 'en' ? 'ru' : 'en')}
            title={t('Language: English (click for Russian)')} aria-label={t('Language: English (click for Russian)')}>
            <span className="flex items-center gap-0.5"><span aria-hidden="true">{LANG_FLAGS[language]}</span><span className="text-[10px] font-semibold uppercase">{language}</span></span>
          </button>
          <button type="button" className="tb sun" onClick={theme.cycle} title={themeLabel(theme.mode, theme.systemDark)} aria-label={themeLabel(theme.mode, theme.systemDark)} data-theme-button={theme.mode}>
            <span className="relative inline-flex">{icon.icon}{icon.auto && <span className="absolute -right-2 -top-1.5 text-[8px] font-bold leading-none">A</span>}</span>
          </button>
        </div>
        {/* the panels slide down inside the sticky header, so they open under the toolbar wherever the page is scrolled */}
        <div className="w-full px-3 sm:px-6">
          <SlidePanel id="help-wrap" open={help.open} title={`❓ ${t('How to use')}`} onClose={help.hide}><HelpPanel /></SlidePanel>
          <SlidePanel id="settings-wrap" open={settingsPanel.open} title={`⚙️ ${t('Settings')}`} onClose={settingsPanel.hide}>
            <SettingsPanel settings={settings} voices={voiceList} hasDoc={!!doc} onChange={changeSettings} onTest={test}
              onForget={() => { player?.dispose(); forget(storage()); setDoc(null); setView('open'); }} />
          </SlidePanel>
        </div>
      </header>

      <main className="flex w-full flex-1 flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6">
        {!speechSupported() && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-200">{t('This browser cannot read aloud. Try Chrome, Safari, Edge or Firefox.')}</p>
        )}
        {(doc || extracting || problem) && <Steps steps={steps} />}
        {problem && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{problemText(problem)}</p>}
        {extracting && (
          <p className="text-sm text-slate-600 dark:text-slate-300" role="status">
            {extracting.all ? t('Reading page {n} of {m}', { n: extracting.done, m: extracting.all }) : t('Opening the file')}
          </p>
        )}
        {voiceError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-200">{speechErrorText(voiceError)}</p>}

        {(view === 'open' || !reading) && (
          <OpenCard onFile={(f) => { void openFile(f); }} onText={openText} busy={!!extracting} backTo={doc && view === 'open' ? doc.title : ''} onBack={() => setView('read')} />
        )}

        {reading && view === 'read' && (
          <>
            <div className="flex w-full flex-col gap-2">
              <div className="flex items-start gap-3">
                <h1 className="flex-1 text-lg font-bold leading-tight sm:text-xl" lang={reading.doc.lang === 'other' ? undefined : reading.doc.lang}>{reading.doc.title}</h1>
                <TextSize value={settings.textSize} onChange={(textSize) => changeSettings({ textSize })} />
              </div>
              {chapters.length > 1 && (
                <div className="flex items-center gap-2">
                  <button type="button" className="btn sm" disabled={viewChapter <= 0} onClick={() => setViewChapter(viewChapter - 1)} aria-label={t('Previous chapter')} title={t('Previous chapter')}>‹</button>
                  <select className="inp min-h-9 flex-1 py-1 text-sm" value={viewChapter} aria-label={t('Chapter')} onChange={(e) => setViewChapter(Number(e.target.value))}>
                    {chapters.map((c, i) => <option key={i} value={i}>{c.level === 2 ? '   ' : ''}{c.title}{c.skip ? ` (${t('skipped')})` : ''}</option>)}
                  </select>
                  <button type="button" className="btn sm" disabled={viewChapter >= chapters.length - 1} onClick={() => setViewChapter(viewChapter + 1)} aria-label={t('Next chapter')} title={t('Next chapter')}>›</button>
                </div>
              )}
              {viewChapter !== playingChapter && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn sm" onClick={() => setViewChapter(playingChapter)}>↩ {t('Back to the sentence being read')}</button>
                  <button type="button" className="btn sm" onClick={() => { const p = reading.firstFrom(chapters[viewChapter]?.start ?? 0); if (p) pick(p); }}>▶ {t('Read this chapter')}</button>
                </div>
              )}
            </div>
            <Reader reading={reading} chapter={viewChapter} pos={ps.pos} follow={follow && viewChapter === playingChapter} onPick={pick} textSize={settings.textSize}
              onUserScroll={() => { scrolledAt.current = Date.now(); setFollow(false); }} />
          </>
        )}
      </main>

      {reader && player && (
        <PlayerBar status={ps.status} rate={settings.rate} chapterTitle={chapters[playingChapter]?.title ?? reading.doc.title}
          progress={ps.status === 'ended' ? 1 : reading.progress(ps.pos)} secondsLeft={ps.status === 'ended' ? 0 : reading.secondsLeft(ps.pos, settings.rate)}
          onToggle={toggle} onPrev={() => player.prev()} onNext={() => player.next()} onRate={() => changeSettings({ rate: nextRate(settings.rate) })} />
      )}
    </div>
  );
}

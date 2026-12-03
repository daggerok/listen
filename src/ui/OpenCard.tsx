/// <reference lib="esnext" />
import { useRef, useState } from 'react';
import { t } from '../app/i18n';

// Step 1: a file from the device (or dropped on the page) or pasted text. The input has no accept list: iOS greys
// out types it does not know, and the app tells unsupported files apart itself. compact: under the library list the
// welcome text gives way to a short heading
export function OpenCard({ onFile, onText, busy, compact }: { onFile: (f: File) => void; onText: (s: string) => void; busy: boolean; compact: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-5" data-open-card>
      {compact ? (
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">📄 {t('Open another text')}</h2>
      ) : (
        <div className="text-center">
          <h1 className="text-2xl font-bold sm:text-3xl">{t('Listen to any text')}</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{t('Open a PDF or a text file, or paste text. Your browser reads it aloud in English or Russian. Free, no ads, no limits, nothing leaves your device.')}</p>
        </div>
      )}
      <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-600 dark:bg-slate-800">
        <span className="text-4xl" aria-hidden="true">📄</span>
        <button type="button" className="btn primary w-full sm:w-auto" disabled={busy} onClick={() => input.current?.click()}>{t('Open a file')}</button>
        <span className="text-sm text-slate-500 dark:text-slate-400">{t('PDF, TXT or MD. On a computer you can also drop a file anywhere on this page.')}</span>
        <input ref={input} type="file" className="hidden" data-file-input onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="paste" className="text-sm font-semibold">{t('Or paste text')}</label>
        <textarea id="paste" className="inp min-h-40 font-serif leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Paste a chapter, an article or any text here')} />
        <button type="button" className="btn primary self-end" disabled={busy || !text.trim()} onClick={() => onText(text)}>▶ {t('Read aloud')}</button>
      </div>
    </section>
  );
}

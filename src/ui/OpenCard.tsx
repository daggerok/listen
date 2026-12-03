/// <reference lib="esnext" />
import { useRef, useState } from 'react';
import { t } from '../app/i18n';

// Step 1: a file from the device (or dropped on the page) or pasted text, two cards side by side on a wide screen.
// The input has no accept list: iOS greys out types it does not know, and the app tells unsupported files apart
// itself. compact: under the library the welcome text gives way to a short heading, and Open a file steps back
// behind the Continue button of the text being read
export function OpenCard({ onFile, onText, busy, compact }: { onFile: (f: File) => void; onText: (s: string) => void; busy: boolean; compact: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  return (
    <section className="flex w-full flex-col gap-4" data-open-card>
      {compact ? (
        <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-dim">{t('Open another text')}</h2>
      ) : (
        <div className="mx-auto max-w-2xl py-4 text-center sm:py-8">
          <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{t('Listen to any text')}</h1>
          <p className="mt-4 text-base leading-relaxed text-dim sm:text-lg">{t('Open a PDF or a text file, or paste text. Your browser reads it aloud in English or Russian. Free, no ads, no limits, your files stay on your device.')}</p>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-line bg-card/60 p-6 text-center sm:p-8">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-accent-soft text-3xl" aria-hidden="true">📄</span>
          <button type="button" className={`btn lg w-full sm:w-auto ${compact ? '' : 'primary'}`} disabled={busy} onClick={(e) => { e.currentTarget.blur(); input.current?.click(); }}>{t('Open a file')}</button>
          <span className="max-w-xs text-sm leading-relaxed text-dim">{t('PDF, TXT or MD. On a computer you can also drop a file anywhere on this page.')}</span>
          <input ref={input} type="file" className="hidden" data-file-input onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
        </div>
        <div className="flex flex-col gap-3 rounded-3xl border border-line bg-card p-4 shadow-card sm:p-5">
          <label htmlFor="paste" className="px-1 text-sm font-semibold">{t('Or paste text')}</label>
          <textarea id="paste" className="inp !min-h-40 flex-1 resize-y !border-transparent !bg-sunk/60 font-serif leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Paste a chapter, an article or any text here')} />
          <button type="button" className="btn primary self-end" disabled={busy || !text.trim()} onClick={() => onText(text)}><span aria-hidden="true">▶</span>{t('Read aloud')}</button>
        </div>
      </div>
    </section>
  );
}

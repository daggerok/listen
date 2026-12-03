/// <reference lib="esnext" />
import { useRef, useState } from 'react';
import { t } from '../app/i18n';
import type { BookWords } from '../app/words/model';
import { parseWordsFile, WORDS_FILE, wordsFile } from '../app/words/words-file';

// "Save to a file" and "Load from a file" of 📖 Words: the book's words as listen-words.json, for another book or device.
// A loaded file is added to the words the book has (onLoad merges); a file that is not one says so under the buttons
export function FileButtons({ words, onLoad }: { words: BookWords; onLoad: (loaded: BookWords) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<'' | 'loaded' | 'bad'>('');
  const save = () => {
    const url = URL.createObjectURL(new Blob([wordsFile(words)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = WORDS_FILE;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const load = async (file: File | undefined) => {
    if (!file) return;
    const loaded = parseWordsFile(await file.text().catch(() => ''));
    if (loaded) onLoad(loaded);
    setNote(loaded ? 'loaded' : 'bad');
  };
  return (
    <div className="flex flex-col gap-2" data-words-file>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn sm" data-words-save onClick={(e) => { e.currentTarget.blur(); setNote(''); save(); }}>💾 {t('Save to a file')}</button>
        <button type="button" className="btn sm" data-words-load onClick={(e) => { e.currentTarget.blur(); setNote(''); input.current?.click(); }}>📂 {t('Load from a file')}</button>
        <input ref={input} type="file" accept=".json,application/json" className="hidden" data-words-input
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void load(f); }} />
      </div>
      {note && <p className={`text-xs ${note === 'bad' ? 'text-bad' : 'text-dim'}`} role="status">{note === 'bad' ? t('This file has no words of Listen.') : t('The words of the file are added.')}</p>}
    </div>
  );
}

/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { shownLang, type Pair } from '../engine/models';

// 🌐 of the toolbar: original or translation of the open text, one click away wherever the page is scrolled. It says
// what is on the page now: the language in its corner (EN, RU), lit while the translation is read, and on a wide
// screen the word next to it. A click switches to the other one (the first time TranslateNotice asks to download)
export function TranslateButton({ pair, translated, asking, onChoose }: { pair: Pair; translated: boolean; asking: boolean; onChoose: (translated: boolean) => void }) {
  const on = translated || asking;
  const label = pair === 'en-ru'
    ? (translated ? t('Reading the Russian translation. Click: the original') : t('Reading the original. Click: the Russian translation'))
    : (translated ? t('Reading the English translation. Click: the original') : t('Reading the original. Click: the English translation'));
  return (
    <button type="button" className={`tb sm:!w-auto sm:!flex-none sm:px-3 ${on ? 'on' : ''}`} title={label} aria-label={label} aria-pressed={translated}
      data-translate-button={translated ? 'on' : 'off'} onClick={(e) => { e.currentTarget.blur(); onChoose(!on); }}>
      <span aria-hidden="true">🌐</span>
      <span className="hidden text-sm font-semibold sm:inline">{translated ? t('Translation') : t('Original')}</span>
      <span className="tb-badge sm:!static" aria-hidden="true">{shownLang(pair, translated).toUpperCase()}</span>
    </button>
  );
}

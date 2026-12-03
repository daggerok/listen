/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { voiceGender, voicesFor, type Voice } from '../app/voices';
import type { Lang } from '../doc/model';
import { PlayIcon } from './icons';

// The voice of one language: Automatic, then the online voices 🌐 that send the text to their provider (owner Q5: listed
// with a warning, never picked by themselves; owner 2026-12-03: they sound better, so they come first), then the voices
// on this device; each with male or female where the voice is known (voiceGender)
function label(v: Voice): string {
  const g = voiceGender(v);
  return `${v.name} (${v.lang})${g ? ` · ${g === 'male' ? t('male') : t('female')}` : ''}`;
}

export function VoiceSelect({ lang, voices, value, onChange, onTest }: { lang: Lang; voices: Voice[]; value: string; onChange: (uri: string) => void; onTest: () => void }) {
  const { local, online } = voicesFor(voices, lang);
  const none = !local.length && !online.length;
  return (
    <div className="flex items-center gap-2">
      <select className="inp" value={value} onChange={(e) => onChange(e.target.value)} disabled={none} aria-label={lang === 'ru' ? t('Russian voice') : t('English voice')}>
        <option value="">{none ? t('No voice for this language in this browser') : t('Automatic')}</option>
        {online.length > 0 && (
          <optgroup label={t('Online: the text is sent to the voice provider')}>
            {online.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{label(v)} 🌐</option>)}
          </optgroup>
        )}
        {local.length > 0 && (
          <optgroup label={t('On this device')}>
            {local.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{label(v)}</option>)}
          </optgroup>
        )}
      </select>
      <button type="button" className="btn w-11 shrink-0 !px-0 text-accent" onClick={onTest} disabled={none} title={t('Listen to this voice')} aria-label={t('Listen to this voice')}><PlayIcon size={18} /></button>
    </div>
  );
}

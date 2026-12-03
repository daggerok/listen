/// <reference lib="esnext" />
import { t } from '../app/i18n';
import { RATES, type Settings } from '../app/settings';
import type { Voice } from '../app/voices';
import type { Lang } from '../doc/model';
import { Field } from './Field';
import { Segmented } from './Segmented';
import { TextSize } from './TextSize';
import { Toggle } from './Toggle';
import { VoiceSelect } from './VoiceSelect';

export function SettingsPanel({ settings, voices, onChange, onTest, onWords }: {
  settings: Settings; voices: Voice[]; onChange: (p: Partial<Settings>) => void; onTest: (lang: Lang) => void; onWords?: () => void;
}) {
  return (
    <div className="grid gap-x-8 gap-y-6 text-sm md:grid-cols-2">
      <Field label={t('English voice')}>
        <VoiceSelect lang="en" voices={voices} value={settings.voiceEn} onChange={(v) => onChange({ voiceEn: v })} onTest={() => onTest('en')} />
      </Field>
      <Field label={t('Russian voice')}>
        <VoiceSelect lang="ru" voices={voices} value={settings.voiceRu} onChange={(v) => onChange({ voiceRu: v })} onTest={() => onTest('ru')} />
      </Field>
      <Field label={t('Speed')}>
        <Segmented label={t('Speed')} value={settings.rate} options={RATES.map((r) => ({ value: r, text: `${r}×` }))} onChange={(rate) => onChange({ rate })} />
      </Field>
      <Field label={t('Text size')}>
        <TextSize value={settings.textSize} onChange={(textSize) => onChange({ textSize })} wide />
      </Field>
      {onWords && (
        <Field label={t('Words')} hint={t('Terms the translation of the open book keeps, like options as опционы.')}>
          <button type="button" className="btn self-start" onClick={(e) => { e.currentTarget.blur(); onWords(); }}>📖 {t('Words of this book')}</button>
        </Field>
      )}
      <Field label={t('Equations')} hint={t('Equations in books are pictures; only their numbers are text.')}>
        <Segmented label={t('Equations')} value={settings.equations} options={[{ value: 'say', text: t('Say "Equation 1.9"') }, { value: 'skip', text: t('Skip') }]} onChange={(equations) => onChange({ equations })} />
      </Field>
      <Field label={t('Tables')} hint={t('Tables are hard to follow by ear; they stay on the page.')}>
        <Toggle label={t('Skip tables')} checked={settings.skipTables} onChange={(skipTables) => onChange({ skipTables })} />
      </Field>
      <Field label={t('Screen')} hint={t('Voices of the system stop when a phone locks its screen.')}>
        <Toggle label={t('Keep the screen on while reading')} checked={settings.keepAwake} onChange={(keepAwake) => onChange({ keepAwake })} />
      </Field>
      <Field label={t('Privacy')} hint={t('Files and text stay in this browser. No account, no ads, no tracking. Delete a text in 📚 Library. A voice marked 🌐 (in Chrome the English one by default) sends the sentence being read to Google or Microsoft; pick a voice without 🌐 to keep everything on this device.')}>{null}</Field>
    </div>
  );
}

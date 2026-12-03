/// <reference lib="esnext" />
import { t } from '../app/i18n';

// How to use, for a regular person (the same steps as the top of README.md)
export function HelpPanel() {
  const steps = [
    t('Open a PDF or a text file, or paste text.'),
    t('Press ▶. The sentence being read is highlighted; tap any sentence to start from it.'),
    t('⏮ and ⏭ go one sentence back or forward, the 1× button changes the speed.'),
    t('⚙️ picks the English and the Russian voice. Each paragraph is read by the voice of its language.'),
    t('The book and your place in it stay in this browser: come back later and press ▶.'),
    t('📚 Library keeps every text you opened with its place; 📑 Contents shows the parts, switches them off and jumps to a page.'),
    t('🌐 under the title translates an English text into Russian or back, on this device, and reads the translation.'),
  ];
  return (
    <div className="flex flex-col gap-3 text-sm">
      <ol className="flex list-decimal flex-col gap-1.5 pl-5">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      <p className="text-slate-600 dark:text-slate-300">{t('Keys: Space plays and pauses, ← and → go one sentence back or forward.')}</p>
      <p className="text-slate-600 dark:text-slate-300">{t('Coming next: better voices that play with the phone locked, audio files to download.')}</p>
    </div>
  );
}

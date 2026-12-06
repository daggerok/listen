/// <reference lib="esnext" />
import { t } from '../app/i18n';

// How to use, for a regular person (the same steps as the top of README.md)
export function HelpPanel() {
  const steps = [
    t('Open a PDF or a text file, or paste text.'),
    t('Press ▶. The sentence being read is highlighted; tap any sentence to start from it.'),
    t('The buttons around ▶ go back or forward: the nearest pair by a sentence, the next by a paragraph, the outer by a chapter. The 1× button changes the speed.'),
    t('⚙️ picks the English and the Russian voice. Each paragraph is read by the voice of its language.'),
    t('The book and your place in it stay in this browser: come back later and press ▶.'),
    t('📚 Library keeps every text you opened with its place; 📑 Contents shows the parts, switches them off and jumps to a page. On a wide screen the parts are also listed next to the text.'),
    t('🌐 in the top bar and under the title translates an English text into Russian or back, on this device, and reads the translation.'),
    t('The ☀ or 🌙 button shows the theme in use. A click moves Light, then Dark, then Auto. An A on the icon means Auto: the page follows the theme of your system and changes with it at once. The choice is kept for this app only.'),
  ];
  return (
    <div className="flex max-w-prose flex-col gap-3 text-sm leading-relaxed">
      <ol className="flex list-decimal flex-col gap-2 pl-5 marker:font-semibold marker:text-accent">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      <p className="text-dim">{t('Keys: Space plays and pauses, ← and → go one sentence back or forward, Shift+← and Shift+→ one paragraph.')}</p>
      <p className="text-dim">{t('Coming next: better voices that play with the phone locked, audio files to download.')}</p>
    </div>
  );
}

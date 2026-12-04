/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Save and load of 📖 Words are icons (pattern export-import-icons): no text in the button, an svg inside, the words in
// the tooltip and the same in aria-label, starting with the verb, in both languages
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterAll, beforeAll, expect, test } from 'bun:test';

beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://localhost:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterAll(() => GlobalRegistrator.unregister());

const render = async () => {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { FileButtons } = await import('./FileButtons');
  const { NO_WORDS } = await import('../app/words/book-words');
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root') as HTMLElement);
  await act(async () => { root.render(<FileButtons words={NO_WORDS} onLoad={() => undefined} />); });
  const save = document.querySelector('[data-words-save]') as HTMLButtonElement;
  const load = document.querySelector('[data-words-load]') as HTMLButtonElement;
  await act(async () => { root.unmount(); });
  return { save, load };
};

test('save and load are icons, the words are the tooltip and the aria-label', async () => {
  const { lang } = await import('../app/i18n');
  for (const [ui, saveVerb, loadVerb] of [['en', 'Save: ', 'Load: '], ['ru', 'Сохранить: ', 'Загрузить: ']] as const) {
    lang.set(ui);
    const { save, load } = await render();
    for (const [button, verb] of [[save, saveVerb], [load, loadVerb]] as const) {
      expect(button).toBeTruthy();
      expect(button.textContent?.trim()).toBe('');
      expect(button.querySelector('svg')).toBeTruthy();
      expect(button.getAttribute('title')).toBe(button.getAttribute('aria-label'));
      expect(button.getAttribute('title')?.startsWith(verb)).toBe(true);
    }
  }
  lang.set('en');
});

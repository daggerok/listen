/// <reference lib="esnext" />
// Listen: any text read aloud in the browser. Mounts the app; state and rules live in src/app, drawing in src/ui
import { createRoot } from 'react-dom/client';
import { trackKeys } from './app/focus';
import { lang } from './app/i18n';
import { App } from './ui/App';

document.documentElement.lang = lang.get();
trackKeys(document);
const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createNewSave } from '../meta/save';
import '../ui/styles.css';
import '../ui/intro.css';
import { readDebugOptions } from './debug';
import { createI18n } from './i18n';
import { defaultLanguage } from './language';
import { browserStore, createSaveStorage } from './persistence/save-storage';
import { createSaveStore } from './save-store';
import { RootScreen } from './screens/RootScreen';
import { hasWebGL2 } from './webgl';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const store = createSaveStore(
  createSaveStorage(
    browserStore(),
    createNewSave({
      language: defaultLanguage(navigator.language),
      theme: prefersDark ? 'dark' : 'light',
    }),
  ),
);

let startLevelId: number | undefined;
if (import.meta.env.DEV) {
  const debug = readDebugOptions(window.location.search);
  if (debug.mission) startLevelId = debug.level ?? 1;
}

const autoIntro = import.meta.env.MODE !== 'e2e' || window.__e2eAutoIntro === true;

createRoot(container).render(
  <StrictMode>
    <I18nextProvider i18n={createI18n(store.getSnapshot().settings.language)}>
      <RootScreen
        webgl2={hasWebGL2()}
        store={store}
        startLevelId={startLevelId}
        autoIntro={autoIntro}
      />
    </I18nextProvider>
  </StrictMode>,
);

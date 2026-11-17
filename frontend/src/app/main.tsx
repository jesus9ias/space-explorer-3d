import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { creditEntries } from '../content/credits';
import { createNewSave } from '../meta/save';
import '../ui/styles.css';
import '../ui/intro.css';
import { createAudioDirector } from './audio/audio-director';
import { connectAudioToPage } from './audio/connect-page';
import { creditsSettings } from './credits-settings';
import { createWebAudioEngine } from './audio/web-audio-engine';
import type { CinematicKind } from '../content/cinematics';
import { readDebugOptions } from './debug';
import { connectHeldKeys } from './held-keys';
import { connectModalFocus } from './modal-focus';
import { createI18n } from './i18n';
import { defaultLanguage } from './language';
import { browserStore, createSaveStorage, readsNoSave } from './persistence/save-storage';
import { measureDrawing, qualityFromBenchmark } from './quality';
import { createSaveStore } from './save-store';
import { RootScreen } from './screens/RootScreen';
import { hasWebGL2 } from './webgl';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const keyValues = browserStore();
const firstVisit = readsNoSave(keyValues);
const store = createSaveStore(
  createSaveStorage(
    keyValues,
    createNewSave({
      language: defaultLanguage(navigator.language),
      theme: prefersDark ? 'dark' : 'light',
    }),
  ),
);

let startLevelId: number | undefined;
let showStyleGuide = false;
let startCinematic: CinematicKind | undefined;
if (import.meta.env.DEV) {
  const debug = readDebugOptions(window.location.search);
  if (debug.mission) startLevelId = debug.level ?? 1;
  showStyleGuide = debug.styleGuide;
  startCinematic = debug.cinematic;
}

const autoIntro = import.meta.env.MODE !== 'e2e' || window.__e2eAutoIntro === true;
const cinematics = import.meta.env.MODE !== 'e2e' || window.__e2eCinematics === true;
// The author, the site and the repository come from the build, never from source (D-15).
const credits = creditEntries(creditsSettings(import.meta.env));

// The style guide shows dialogs as samples, so none of them may keep the keyboard.
if (!showStyleGuide) connectModalFocus(document);
connectHeldKeys(document);

const audio = createAudioDirector(createWebAudioEngine);
connectAudioToPage(audio, window);
if (import.meta.env.DEV) window.dbgAudio = { snapshot: audio.snapshot };

// Only a first visit measures the machine, after the first screen has painted (D-29).
if (firstVisit && import.meta.env.MODE !== 'e2e' && !showStyleGuide) {
  setTimeout(() => {
    const quality = qualityFromBenchmark(measureDrawing());
    if (quality) {
      store.update((save) => ({ ...save, settings: { ...save.settings, quality } }));
    }
  }, 0);
}

const root = createRoot(container);
const i18n = createI18n(store.getSnapshot().settings.language);

// Behind the same check as the debug options, so that a production build has no trace of it.
if (import.meta.env.DEV && showStyleGuide) {
  void import('./screens/StyleGuide').then(({ StyleGuide }) => {
    root.render(
      <StrictMode>
        <I18nextProvider i18n={i18n}>
          <StyleGuide />
        </I18nextProvider>
      </StrictMode>,
    );
  });
} else {
  root.render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <RootScreen
          webgl2={hasWebGL2()}
          store={store}
          startLevelId={startLevelId}
          autoIntro={autoIntro}
          audio={audio}
          cinematics={cinematics}
          startCinematic={startCinematic}
          credits={credits}
        />
      </I18nextProvider>
    </StrictMode>,
  );
}

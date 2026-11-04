import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import '../ui/styles.css';
import { readDebugOptions } from './debug';
import { createI18n } from './i18n';
import { defaultLanguage } from './language';
import { RootScreen } from './screens/RootScreen';
import { hasWebGL2 } from './webgl';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

const startInMission = import.meta.env.DEV && readDebugOptions(window.location.search).mission;

createRoot(container).render(
  <StrictMode>
    <I18nextProvider i18n={createI18n(defaultLanguage(navigator.language))}>
      <RootScreen webgl2={hasWebGL2()} startInMission={startInMission} />
    </I18nextProvider>
  </StrictMode>,
);

import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '../../content/language';
import { NoWebGLMessage } from '../../ui/NoWebGLMessage';
import { TitleScreen } from '../../ui/TitleScreen';
import { defaultLanguage } from '../language';

export type MissionComponent = ComponentType<{ onExit(): void }>;

// Three.js and the mission stay out of the initial bundle (spec 10.1).
const LazyMissionScreen = lazy(() => import('./MissionScreen'));

interface RootScreenProps {
  webgl2: boolean;
  Mission?: MissionComponent;
  startInMission?: boolean;
}

export function RootScreen({
  webgl2,
  Mission = LazyMissionScreen,
  startInMission = false,
}: RootScreenProps) {
  const { i18n, t } = useTranslation();
  const language = defaultLanguage(i18n.language);
  const [inMission, setInMission] = useState(startInMission);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  if (!webgl2) return <NoWebGLMessage />;

  if (inMission) {
    return (
      <Suspense fallback={<div className="mission-loading">{t('app.loading')}</div>}>
        <Mission onExit={() => setInMission(false)} />
      </Suspense>
    );
  }

  const changeLanguage = (next: Language) => {
    void i18n.changeLanguage(next);
  };

  return (
    <TitleScreen
      language={language}
      onLanguageChange={changeLanguage}
      onLaunch={() => setInMission(true)}
    />
  );
}

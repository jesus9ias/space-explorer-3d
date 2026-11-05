import {
  lazy,
  Suspense,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '../../content/language';
import { LAST_LEVEL_ID, levelById, nextLevel } from '../../content/levels';
import type { LevelConfig, ModuleId, ToolId } from '../../content/types';
import { CONSTANTS } from '../../core/constants';
import { toggleLoadout } from '../../meta/loadout';
import {
  commitMission,
  resetProgress,
  type CommittedItem,
  type MissionEnding,
} from '../../meta/progress';
import { createNewSave, type Theme } from '../../meta/save';
import { BriefingScreen } from '../../ui/BriefingScreen';
import { CongratulationsScreen } from '../../ui/CongratulationsScreen';
import { LevelSelectScreen } from '../../ui/LevelSelectScreen';
import { NoWebGLMessage } from '../../ui/NoWebGLMessage';
import { Notices } from '../../ui/Notices';
import { PlanetDossier } from '../../ui/PlanetDossier';
import { SettingsScreen } from '../../ui/SettingsScreen';
import { defaultLanguage } from '../language';
import { createSaveStorage } from '../persistence/save-storage';
import { INITIAL_ROUTE, route, type Route } from '../router';
import { createSaveStore, type SaveStore } from '../save-store';
import { briefingView, dossierView, levelCards } from '../viewmodels/levels';
import { loadoutView, ownedLoadout, resourcesWithLoadout } from '../viewmodels/storage';
import { StorageContainer } from './StorageContainer';

export interface MissionProps {
  level: LevelConfig;
  unlockedTools: readonly ToolId[];
  loadout: readonly ModuleId[];
  collectedItems: readonly string[];
  onEnded(ending: MissionEnding, items?: readonly CommittedItem[]): void;
  onExit(): void;
  onReplay(): void;
  onNextPlanet?: () => void;
}

export type MissionComponent = ComponentType<MissionProps>;

// Three.js and the mission stay out of the initial bundle (spec 10.1).
const LazyMissionScreen = lazy(() => import('./MissionScreen'));

interface RootScreenProps {
  webgl2: boolean;
  store?: SaveStore;
  Mission?: MissionComponent;
  /** Development only: open this level's mission directly. */
  startLevelId?: number;
}

export function RootScreen({
  webgl2,
  store: givenStore,
  Mission = LazyMissionScreen,
  startLevelId,
}: RootScreenProps) {
  const { i18n, t } = useTranslation();
  const language = defaultLanguage(i18n.language);
  const [store] = useState(
    () =>
      givenStore ??
      createSaveStore(createSaveStorage(null, createNewSave({ language, theme: 'dark' }))),
  );
  const save = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const initial: Route = startLevelId
    ? { screen: 'mission', levelId: startLevelId }
    : INITIAL_ROUTE;
  const [current, dispatch] = useReducer(route, initial);
  const congratulationsDue = useRef(false);
  // The loadout being chosen in the briefing. It is saved on Launch (spec 10.2).
  const [draftLoadout, setDraftLoadout] = useState(save.loadout);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.theme = save.settings.theme;
  }, [save.settings.theme]);

  if (!webgl2) return <NoWebGLMessage />;

  const changeLanguage = (next: Language) => {
    void i18n.changeLanguage(next);
    store.update((previous) => ({
      ...previous,
      settings: { ...previous.settings, language: next },
    }));
  };
  const changeTheme = (theme: Theme) => {
    store.update((previous) => ({ ...previous, settings: { ...previous.settings, theme } }));
  };
  const back = () => dispatch({ type: 'back' });
  const notices = (
    <Notices storageAvailable={store.storageAvailable()} saveWarnings={store.warnings} />
  );

  if (current.screen === 'briefing') {
    const level = levelById(current.levelId);
    const equipped = ownedLoadout(save, draftLoadout);
    return (
      <>
        {notices}
        <BriefingScreen
          view={{
            ...briefingView(level, save.tools, CONSTANTS),
            slug: level.slug,
            ...resourcesWithLoadout(level, equipped, save.tools, CONSTANTS),
          }}
          loadout={loadoutView(save, level, equipped)}
          onToggleModule={(id) => setDraftLoadout(toggleLoadout(equipped, id))}
          onLaunch={() => {
            store.update((previous) => ({ ...previous, loadout: equipped }));
            dispatch({ type: 'launch' });
          }}
          onBack={back}
        />
      </>
    );
  }

  if (current.screen === 'mission') {
    const { levelId } = current;
    const onEnded = (ending: MissionEnding, items: readonly CommittedItem[] = []) => {
      const first = !store.getSnapshot().levels[levelId]?.completions;
      if (ending === 'COMPLETE' && levelId === LAST_LEVEL_ID && first) {
        congratulationsDue.current = true;
      }
      store.update((previous) => commitMission(previous, levelId, ending, items));
    };
    return (
      <Suspense fallback={<div className="mission-loading">{t('app.loading')}</div>}>
        <Mission
          level={levelById(levelId)}
          unlockedTools={save.tools}
          loadout={save.loadout}
          collectedItems={save.storage.itemsCollected}
          onEnded={onEnded}
          onExit={() => {
            dispatch({ type: 'exitMission', firstFinalCompletion: congratulationsDue.current });
            congratulationsDue.current = false;
          }}
          onReplay={() => dispatch({ type: 'replay' })}
          onNextPlanet={nextLevel(levelId) ? () => dispatch({ type: 'nextPlanet' }) : undefined}
        />
      </Suspense>
    );
  }

  if (current.screen === 'congratulations') {
    return <CongratulationsScreen onContinue={back} />;
  }

  return (
    <>
      {notices}
      <LevelSelectScreen
        cards={levelCards(save)}
        language={language}
        onPlay={(levelId) => dispatch({ type: 'openBriefing', levelId })}
        onInfo={(levelId) => dispatch({ type: 'openDossier', levelId })}
        onSettings={() => dispatch({ type: 'openSettings' })}
        onStorage={() => dispatch({ type: 'openStorage' })}
        onLanguageChange={changeLanguage}
      />
      {current.screen === 'dossier' && (
        <PlanetDossier view={dossierView(save, current.levelId)} onClose={back} />
      )}
      {current.screen === 'storage' && <StorageContainer save={save} onClose={back} />}
      {current.screen === 'settings' && (
        <SettingsScreen
          language={language}
          theme={save.settings.theme}
          onLanguageChange={changeLanguage}
          onThemeChange={changeTheme}
          onReset={() => store.update(resetProgress)}
          onClose={back}
        />
      )}
    </>
  );
}

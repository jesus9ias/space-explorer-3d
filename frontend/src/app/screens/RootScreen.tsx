import {
  lazy,
  Suspense,
  useCallback,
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
import { IntroScene } from '../../intro/IntroScene';
import { newAchievements, recordExplosion, type CompletedRun } from '../../meta/achievements';
import { toggleLoadout } from '../../meta/loadout';
import {
  commitMission,
  markIntroSeen,
  resetProgress,
  setPlayerName,
  type CommittedItem,
  type MissionEnding,
} from '../../meta/progress';
import { createNewSave, type Save, type Theme } from '../../meta/save';
import { AchievementsScreen } from '../../ui/AchievementsScreen';
import { AchievementToasts } from '../../ui/AchievementToasts';
import { BriefingScreen } from '../../ui/BriefingScreen';
import { CongratulationsScreen } from '../../ui/CongratulationsScreen';
import { LeaderboardScreen } from '../../ui/LeaderboardScreen';
import { LevelSelectScreen } from '../../ui/LevelSelectScreen';
import { NoWebGLMessage } from '../../ui/NoWebGLMessage';
import { Notices } from '../../ui/Notices';
import { PlanetDossier } from '../../ui/PlanetDossier';
import { SettingsScreen } from '../../ui/SettingsScreen';
import type { CompleteSummaryView } from '../../ui/view-types';
import { defaultLanguage } from '../language';
import { localDate } from '../local-date';
import { createSaveStorage } from '../persistence/save-storage';
import { INITIAL_ROUTE, route, type Route } from '../router';
import { createSaveStore, type SaveStore } from '../save-store';
import { briefingView, dossierView, levelCards } from '../viewmodels/levels';
import { achievementsView, completeSummaryView, leaderboardView } from '../viewmodels/score';
import { loadoutView, ownedLoadout, resourcesWithLoadout } from '../viewmodels/storage';
import { IntroContainer } from './IntroContainer';
import { StorageContainer } from './StorageContainer';
import { useAchievementToasts } from './use-achievement-toasts';

export interface MissionProps {
  level: LevelConfig;
  unlockedTools: readonly ToolId[];
  loadout: readonly ModuleId[];
  collectedItems: readonly string[];
  /** What the commit of the mission recorded, once it has ended in COMPLETE. */
  summary?: CompleteSummaryView | null;
  onEnded(ending: MissionEnding, items?: readonly CommittedItem[], run?: CompletedRun): void;
  onExploded?: () => void;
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
  startLevelId?: number | undefined;
  /** Whether a first visit opens the story by itself (D-27). */
  autoIntro?: boolean;
}

export function RootScreen({
  webgl2,
  store: givenStore,
  Mission = LazyMissionScreen,
  startLevelId,
  autoIntro = false,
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
  const [summary, setSummary] = useState<CompleteSummaryView | null>(null);
  const { toasts, announce } = useAchievementToasts();
  const [introOpen, setIntroOpen] = useState(
    () => autoIntro && !startLevelId && !store.getSnapshot().introSeen,
  );
  const closeIntro = useCallback(() => setIntroOpen(false), []);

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
  const toastLayer = <AchievementToasts toasts={toasts} />;
  /** Applies a change, announces what it earned and hands back the saves on either side. */
  const saveAndAnnounce = (change: (previous: Save) => Save) => {
    const before = store.getSnapshot();
    store.update(change);
    const after = store.getSnapshot();
    announce(newAchievements(before, after));
    return { before, after };
  };

  if (current.screen === 'briefing') {
    const level = levelById(current.levelId);
    const equipped = ownedLoadout(save, draftLoadout);
    return (
      <>
        {notices}
        {toastLayer}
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
    const onEnded = (
      ending: MissionEnding,
      items: readonly CommittedItem[] = [],
      run?: CompletedRun,
    ) => {
      const first = !store.getSnapshot().levels[levelId]?.completions;
      if (ending === 'COMPLETE' && levelId === LAST_LEVEL_ID && first) {
        congratulationsDue.current = true;
      }
      const date = localDate();
      const { before, after } = saveAndAnnounce((previous) =>
        commitMission(previous, levelId, ending, items, { run, date }),
      );
      setSummary(
        ending === 'COMPLETE' && run
          ? completeSummaryView(before, after, levelId, items, run.result)
          : null,
      );
    };
    return (
      <>
        {toastLayer}
        <Suspense fallback={<div className="mission-loading">{t('app.loading')}</div>}>
          <Mission
            level={levelById(levelId)}
            unlockedTools={save.tools}
            loadout={save.loadout}
            collectedItems={save.storage.itemsCollected}
            summary={summary}
            onEnded={onEnded}
            onExploded={() => saveAndAnnounce((previous) => recordExplosion(previous, localDate()))}
            onExit={() => {
              dispatch({ type: 'exitMission', firstFinalCompletion: congratulationsDue.current });
              congratulationsDue.current = false;
            }}
            onReplay={() => dispatch({ type: 'replay' })}
            onNextPlanet={nextLevel(levelId) ? () => dispatch({ type: 'nextPlanet' }) : undefined}
          />
        </Suspense>
      </>
    );
  }

  if (current.screen === 'congratulations') {
    return (
      <>
        {toastLayer}
        <CongratulationsScreen onContinue={back} backdrop={<IntroScene paragraph={null} />} />
      </>
    );
  }

  return (
    <>
      {notices}
      {toastLayer}
      <LevelSelectScreen
        cards={levelCards(save)}
        language={language}
        onPlay={(levelId) => dispatch({ type: 'openBriefing', levelId })}
        onInfo={(levelId) => dispatch({ type: 'openDossier', levelId })}
        onSettings={() => dispatch({ type: 'openSettings' })}
        onStorage={() => dispatch({ type: 'openStorage' })}
        onLeaderboard={() => dispatch({ type: 'openLeaderboard' })}
        onAchievements={() => dispatch({ type: 'openAchievements' })}
        onReplayIntro={() => setIntroOpen(true)}
        onLanguageChange={changeLanguage}
      />
      {introOpen && (
        <IntroContainer onBegin={() => store.update(markIntroSeen)} onClose={closeIntro} />
      )}
      {current.screen === 'dossier' && (
        <PlanetDossier view={dossierView(save, current.levelId)} onClose={back} />
      )}
      {current.screen === 'storage' && <StorageContainer save={save} onClose={back} />}
      {current.screen === 'leaderboard' && (
        <LeaderboardScreen view={leaderboardView(save)} onClose={back} />
      )}
      {current.screen === 'achievements' && (
        <AchievementsScreen view={achievementsView(save)} onClose={back} />
      )}
      {current.screen === 'settings' && (
        <SettingsScreen
          language={language}
          theme={save.settings.theme}
          playerName={save.settings.playerName}
          onPlayerNameChange={(name) => store.update((previous) => setPlayerName(previous, name))}
          onLanguageChange={changeLanguage}
          onThemeChange={changeTheme}
          onReset={() => store.update(resetProgress)}
          onClose={back}
        />
      )}
    </>
  );
}

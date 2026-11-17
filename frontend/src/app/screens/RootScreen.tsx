import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '../../content/language';
import {
  OUTRO_APPROACH_SHOT,
  OUTRO_CONGRATULATIONS_MS,
  type CinematicKind,
} from '../../content/cinematics';
import type { CreditEntry } from '../../content/credits';
import { QUALITY_PRESETS, type QualityLevel } from '../../content/quality';
import { ENDING_LEVEL_ID, levelById, nextLevel } from '../../content/levels';
import { transmissionFor, type TransmissionLine } from '../../content/transmissions';
import type { LevelConfig, ModuleId, Region, ToolId } from '../../content/types';
import { CONSTANTS } from '../../core/constants';
import { IntroScene } from '../../intro/IntroScene';
import { newAchievements, recordExplosion, type CompletedRun } from '../../meta/achievements';
import { slotsFor, toggleLoadout } from '../../meta/loadout';
import {
  commitMission,
  isGameComplete,
  markIntroSeen,
  markTransmissionSeen,
  resetProgress,
  setPlayerName,
  type CommittedItem,
  type FrontierCargo,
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
import type { AudioDirector } from '../audio/audio-director';
import { defaultLanguage } from '../language';
import { localDate } from '../local-date';
import { createSaveStorage } from '../persistence/save-storage';
import { INITIAL_ROUTE, route, type Route } from '../router';
import { createSaveStore, type SaveStore } from '../save-store';
import {
  briefingView,
  campaignView,
  defaultRegion,
  dossierView,
  levelCards,
  regionTabs,
} from '../viewmodels/levels';
import { achievementsView, completeSummaryView, leaderboardView } from '../viewmodels/score';
import { loadoutView, ownedLoadout, resourcesWithLoadout } from '../viewmodels/storage';
import { CinematicBackdrop, prefersReducedMotion, useCinematicPlayer } from './cinematic';
import { IntroContainer } from './IntroContainer';
import type { OutroStart } from '../outro-state';
import { FinalContainer } from './FinalContainer';
import { OutroContainer } from './OutroContainer';
import { StorageContainer } from './StorageContainer';
import { useAchievementToasts } from './use-achievement-toasts';

export interface MissionProps {
  level: LevelConfig;
  unlockedTools: readonly ToolId[];
  loadout: readonly ModuleId[];
  collectedItems: readonly string[];
  /** Relic drops in storage, which do not drop again (spec 18.6). */
  ownedRelics?: readonly string[];
  /** What the commit of the mission recorded, once it has ended in COMPLETE. */
  summary?: CompleteSummaryView | null;
  audio?: AudioDirector | undefined;
  quality?: QualityLevel;
  reducedFlash?: boolean;
  /** The transmission that holds this launch's orbit (spec 18.5). */
  transmission?: readonly TransmissionLine[] | undefined;
  /** Whether it has been seen before, and so has Skip. */
  transmissionSkippable?: boolean;
  onTransmissionSeen?: () => void;
  onEnded(
    ending: MissionEnding,
    items?: readonly CommittedItem[],
    run?: CompletedRun,
    frontier?: FrontierCargo,
  ): void;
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
  /** With none, the game runs silent. */
  audio?: AudioDirector | undefined;
  /** Whether the story is drawn in 3D, over its fallback (D-47). */
  cinematics?: boolean;
  /** Development only: open a cinematic directly. */
  startCinematic?: CinematicKind | undefined;
  /** The lines of the credits of the ending, from the build's settings (spec 8.1). */
  credits?: readonly CreditEntry[];
}

const NO_CREDITS: readonly CreditEntry[] = [];

export function RootScreen({
  webgl2,
  store: givenStore,
  Mission = LazyMissionScreen,
  startLevelId,
  autoIntro = false,
  audio,
  cinematics = false,
  startCinematic,
  credits = NO_CREDITS,
}: RootScreenProps) {
  const { i18n, t } = useTranslation();
  const language = defaultLanguage(i18n.language);
  const [store] = useState(
    () =>
      givenStore ??
      createSaveStore(createSaveStorage(null, createNewSave({ language, theme: 'dark' }))),
  );
  const save = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const initial: Route =
    startCinematic === 'outro'
      ? { screen: 'congratulations' }
      : startLevelId
        ? { screen: 'mission', levelId: startLevelId }
        : INITIAL_ROUTE;
  const [current, dispatch] = useReducer(route, initial);
  const congratulationsDue = useRef(false);
  // The first commit of the wormhole key leads into the final ending (spec 8.2).
  const finalDue = useRef(false);
  // The loadout being chosen in the briefing. It is saved on Launch (spec 10.2).
  const [draftLoadout, setDraftLoadout] = useState(save.loadout);
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);
  const [summary, setSummary] = useState<CompleteSummaryView | null>(null);
  const { toasts, announce } = useAchievementToasts();
  const [introOpen, setIntroOpen] = useState(
    () =>
      startCinematic === 'intro' ||
      (autoIntro && !startLevelId && !startCinematic && !store.getSnapshot().introSeen),
  );
  const closeIntro = useCallback(() => setIntroOpen(false), []);
  // The ending, over the selector, from where it starts (spec 8.1).
  const [outro, setOutro] = useState<OutroStart | null>(null);
  const closeOutro = useCallback(() => setOutro(null), []);
  const inEnding = current.screen === 'congratulations' || outro !== null;
  const [finalOpen, setFinalOpen] = useState(startCinematic === 'final');
  const closeFinal = useCallback(() => setFinalOpen(false), []);

  const { maxPixelRatio, planetDetail } = QUALITY_PRESETS[save.settings.quality];
  const { reducedFlash } = save.settings;
  const cinematicOptions = useMemo(
    () => (cinematics ? { maxPixelRatio, planetDetail, reducedFlash } : null),
    [cinematics, maxPixelRatio, planetDetail, reducedFlash],
  );
  // It lives here, because its canvas goes from the congratulations to the overlay of the ending.
  const outroCinematic = useCinematicPlayer('outro', inEnding ? cinematicOptions : null);
  const finalCinematic = useCinematicPlayer('final', finalOpen ? cinematicOptions : null);

  // The clock goes on with the montage, and the button goes to the credits. Neither skips the surprise.
  const leaveCongratulations = useCallback((start: OutroStart) => {
    setOutro(start);
    dispatch({ type: 'back' });
  }, []);
  const congratulating = current.screen === 'congratulations' && !outroCinematic.pending;
  useEffect(() => {
    if (!congratulating) return undefined;
    const timer = setTimeout(() => leaveCongratulations('montage'), OUTRO_CONGRATULATIONS_MS);
    return () => clearTimeout(timer);
  }, [congratulating, leaveCongratulations]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.theme = save.settings.theme;
  }, [save.settings.theme]);

  useEffect(() => {
    audio?.setVolumes(save.settings.musicVolume, save.settings.sfxVolume);
  }, [audio, save.settings.musicVolume, save.settings.sfxVolume]);

  // A mission plays its own track, the intro keeps its own, and the ending leads its own (spec 9.4).
  const inMission = current.screen === 'mission';
  const outroOpen = outro !== null;
  const congratulationsOpen = current.screen === 'congratulations';
  useEffect(() => {
    if (inMission || outroOpen || finalOpen) return;
    audio?.playTrack(introOpen ? null : congratulationsOpen ? 'farewell' : 'menu');
  }, [audio, inMission, introOpen, outroOpen, finalOpen, congratulationsOpen]);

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
  const changeSettings = (change: Partial<Save['settings']>) => {
    store.update((previous) => ({ ...previous, settings: { ...previous.settings, ...change } }));
  };
  const back = () => {
    audio?.uiBack();
    dispatch({ type: 'back' });
  };
  const notices = (
    <Notices storageAvailable={store.storageAvailable()} saveWarnings={store.warnings} />
  );
  const toastLayer = <AchievementToasts toasts={toasts} />;
  /** Applies a change, announces what it earned and hands back the saves on either side. */
  const saveAndAnnounce = (change: (previous: Save) => Save) => {
    const before = store.getSnapshot();
    store.update(change);
    const after = store.getSnapshot();
    const earned = newAchievements(before, after);
    announce(earned);
    if (earned.length > 0) audio?.playCue({ id: 'achievement', rate: 1 });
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
            ...briefingView(level, save.tools, CONSTANTS, save.frontier.relics),
            slug: level.slug,
            ...resourcesWithLoadout(level, equipped, save.tools, CONSTANTS, save.frontier.relics),
          }}
          worldType={level.worldType}
          loadout={loadoutView(save, level, equipped)}
          onToggleModule={(id) => setDraftLoadout(toggleLoadout(equipped, id, slotsFor(level)))}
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
      frontier?: FrontierCargo,
    ) => {
      const first = !store.getSnapshot().levels[levelId]?.completions;
      if (ending === 'COMPLETE' && levelId === ENDING_LEVEL_ID && first) {
        congratulationsDue.current = true;
      }
      const date = localDate();
      const { before, after } = saveAndAnnounce((previous) =>
        commitMission(previous, levelId, ending, items, { run, date, frontier }),
      );
      finalDue.current = !before.frontier.wormholeKey && after.frontier.wormholeKey;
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
            ownedRelics={save.frontier.relics}
            summary={summary}
            audio={audio}
            quality={save.settings.quality}
            reducedFlash={save.settings.reducedFlash}
            transmission={transmissionFor(levelId)}
            transmissionSkippable={save.frontier.transmissionsSeen.includes(levelId)}
            onTransmissionSeen={() =>
              store.update((previous) => markTransmissionSeen(previous, levelId))
            }
            onEnded={onEnded}
            onExploded={() => saveAndAnnounce((previous) => recordExplosion(previous, localDate()))}
            onExit={() => {
              dispatch({ type: 'exitMission', firstFinalCompletion: congratulationsDue.current });
              congratulationsDue.current = false;
              if (finalDue.current) setFinalOpen(true);
              finalDue.current = false;
            }}
            onReplay={() => {
              finalDue.current = false;
              dispatch({ type: 'replay' });
            }}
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
        <CongratulationsScreen
          onContinue={() => {
            audio?.uiBack();
            leaveCongratulations('credits');
          }}
          backdrop={
            <>
              <IntroScene paragraph={null} />
              <CinematicBackdrop cinematic={outroCinematic} shot={OUTRO_APPROACH_SHOT} />
            </>
          }
        />
      </>
    );
  }

  const lastLevelDone = (save.levels[ENDING_LEVEL_ID]?.completions ?? 0) > 0;
  // The tab chosen in this session, never saved (spec 18.2).
  const shownRegion = selectedRegion ?? defaultRegion(save);
  const tabs = regionTabs(save, shownRegion);

  return (
    <>
      {notices}
      {toastLayer}
      <LevelSelectScreen
        cards={levelCards(save, tabs ? shownRegion : 1)}
        campaign={campaignView(save, tabs ? shownRegion : 1)}
        {...(tabs && { regions: tabs, onRegionChange: setSelectedRegion })}
        language={language}
        onPlay={(levelId) => dispatch({ type: 'openBriefing', levelId })}
        onInfo={(levelId) => dispatch({ type: 'openDossier', levelId })}
        onSettings={() => dispatch({ type: 'openSettings' })}
        onStorage={() => dispatch({ type: 'openStorage' })}
        onLeaderboard={() => dispatch({ type: 'openLeaderboard' })}
        onAchievements={() => dispatch({ type: 'openAchievements' })}
        onReplayIntro={() => setIntroOpen(true)}
        {...(lastLevelDone && { onReplayOutro: () => setOutro('replay') })}
        {...(isGameComplete(save) && { onReplayFinal: () => setFinalOpen(true) })}
        onLanguageChange={changeLanguage}
      />
      {outro && (
        <OutroContainer
          start={outro}
          cinematic={outroCinematic}
          credits={credits}
          reducedMotion={cinematics && prefersReducedMotion()}
          audio={audio}
          onClose={closeOutro}
        />
      )}
      {finalOpen && (
        <FinalContainer
          cinematic={finalCinematic}
          credits={credits}
          reducedMotion={cinematics && prefersReducedMotion()}
          silent={save.settings.musicVolume === 0}
          audio={audio}
          onClose={closeFinal}
        />
      )}
      {introOpen && (
        <IntroContainer
          cinematics={cinematicOptions}
          silent={save.settings.musicVolume === 0}
          onBegin={() => store.update(markIntroSeen)}
          onClose={closeIntro}
        />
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
          musicVolume={save.settings.musicVolume}
          sfxVolume={save.settings.sfxVolume}
          quality={save.settings.quality}
          reducedFlash={save.settings.reducedFlash}
          onReducedFlashChange={(reducedFlash) => changeSettings({ reducedFlash })}
          onMusicVolumeChange={(musicVolume) => changeSettings({ musicVolume })}
          onSfxVolumeChange={(sfxVolume) => changeSettings({ sfxVolume })}
          onQualityChange={(quality) => changeSettings({ quality })}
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

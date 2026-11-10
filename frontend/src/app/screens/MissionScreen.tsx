import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { LAUNCH } from '../../content/launch';
import { CONSTANTS } from '../../core/constants';
import { frontierCargo, itemsInCargo } from '../../core/mission/escape';
import { applyLoadout } from '../../meta/loadout';
import { runResultOf } from '../../meta/score';
import { createMissionRenderer } from '../../render/mission-renderer';
import { ControlsHelp } from '../../ui/ControlsHelp';
import { MissionHud } from '../../ui/MissionHud';
import { PauseMenu } from '../../ui/PauseMenu';
import { ResultScreen } from '../../ui/ResultScreen';
import { ScreenEffects } from '../../ui/ScreenEffects';
import { TouchControls } from '../../ui/TouchControls';
import type { CompleteSummaryView } from '../../ui/view-types';
import {
  createDebugProbe,
  installDebugApi,
  jumpToPhase,
  NO_DEBUG,
  readDebugOptions,
  recordSample,
} from '../debug';
import { createFixedStepLoop, runOnAnimationFrames } from '../game-loop';
import { createHudStore, type HudStore } from '../hud-store';
import { createKeyboard, isTouchDevice, type Keyboard } from '../input';
import { promptForTouch } from '../viewmodels/hud';
import { createMissionController, type MissionController } from '../mission-controller';
import { renderQualityFor } from '../quality';
import { createMissionAudio } from '../audio/mission-audio';
import type { GameEvent } from '../../core/mission/events';
import type { MissionProps } from './RootScreen';
import { TransmissionContainer } from './TransmissionContainer';
import type { TransmissionLine } from '../../content/transmissions';
import type { AudioDirector } from '../audio/audio-director';

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
const MAX_SEED = 2 ** 31;

interface Session {
  controller: MissionController;
  store: HudStore;
  keyboard: Keyboard;
  touch: boolean;
}

function PerfReadout() {
  const [text, setText] = useState('');
  useEffect(() => {
    const timer = setInterval(() => {
      const perf = window.dbg?.perf();
      if (!perf) return;
      setText(
        `${perf.fps.toFixed(0)} fps · 1% ${perf.lowFps.toFixed(0)} fps · worst ` +
          `${perf.worstMs.toFixed(0)} ms · step ${perf.stepAverageMs.toFixed(3)} ms · load ` +
          `${perf.loadMs.toFixed(0)} ms`,
      );
    }, 500);
    return () => clearInterval(timer);
  }, []);
  return <div className="perf-readout">{text}</div>;
}

function MissionOverlay({
  session,
  summary,
  reducedFlash,
  transmission,
  audio,
  onExit,
  onReplay,
  onNextPlanet,
}: {
  session: Session;
  summary: CompleteSummaryView | null | undefined;
  reducedFlash: boolean;
  transmission: readonly TransmissionLine[] | undefined;
  audio: AudioDirector | undefined;
  onExit(): void;
  onReplay(): void;
  onNextPlanet?: () => void;
}) {
  const { controller, store, keyboard, touch } = session;
  const { hud, result, paused, helpOpen } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  const holding = useSyncExternalStore(controller.subscribe, () => controller.transmission);
  const canRetry = useSyncExternalStore(controller.subscribe, () => controller.canRetry);
  const endTransmission = useCallback(() => controller.endTransmission(), [controller]);

  return (
    <>
      <ScreenEffects
        underwater={hud.underwater}
        entryFading={hud.entryFading}
        damageCount={hud.damageCount}
        reducedFlash={reducedFlash}
      />
      <MissionHud view={touch ? promptForTouch(hud) : hud} />
      {holding && transmission && (
        <TransmissionContainer
          lines={transmission}
          skippable={holding.skippable}
          audio={audio}
          onEnd={endTransmission}
        />
      )}
      {touch && !paused && !result && !holding && (
        <TouchControls
          showBoost={hud.orbit !== null}
          showLaser={(hud.planet?.laserPercent ?? null) !== null}
          showRadar={hud.planet !== null}
          showFire={(hud.planet?.combat ?? null) !== null}
          onHold={keyboard.hold}
          onRelease={keyboard.release}
          onPause={controller.pause}
        />
      )}
      {paused && !helpOpen && (
        <PauseMenu
          onContinue={controller.resume}
          onRestart={controller.restart}
          onExit={onExit}
          {...(!touch && { onHelp: () => controller.action('help') })}
        />
      )}
      {helpOpen && <ControlsHelp onClose={controller.closeHelp} />}
      {result && (
        <ResultScreen
          view={result}
          summary={summary}
          onRestart={result.kind === 'complete' ? onReplay : controller.restart}
          {...(canRetry && { onRetry: controller.retry })}
          onExit={onExit}
          onNext={onNextPlanet}
        />
      )}
    </>
  );
}

export default function MissionScreen({
  level,
  unlockedTools,
  loadout,
  collectedItems,
  ownedRelics = [],
  summary,
  audio,
  quality = 'medium',
  reducedFlash = false,
  transmission,
  transmissionSkippable = false,
  onTransmissionSeen,
  onEnded,
  onExploded,
  onExit,
  onReplay,
  onNextPlanet,
}: MissionProps) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const debug = import.meta.env.DEV ? readDebugOptions(window.location.search) : NO_DEBUG;
  const latestOnEnded = useRef(onEnded);
  const latestOnExploded = useRef(onExploded);
  const latestOnTransmissionSeen = useRef(onTransmissionSeen);
  useEffect(() => {
    latestOnEnded.current = onEnded;
    latestOnExploded.current = onExploded;
    latestOnTransmissionSeen.current = onTransmissionSeen;
  }, [onEnded, onExploded, onTransmissionSeen]);

  useEffect(() => {
    let cleanup = () => undefined as void;

    // In a timeout, so that the loading text paints first and a discarded mount builds nothing.
    const timer = setTimeout(() => {
      const started = performance.now();
      const controller = createMissionController({
        params: applyLoadout(level, loadout, unlockedTools, CONSTANTS, ownedRelics),
        collectedItems: [...collectedItems],
        ownedRelics: [...ownedRelics],
        restartDepartureTime: LAUNCH.exitSeconds,
        orbitGod: debug.god,
        ...(transmission && { transmission: { skippable: transmissionSkippable } }),
        nextSeed: () => Math.floor(Math.random() * MAX_SEED),
      });
      if (import.meta.env.DEV && debug.phase) {
        controller.setStateForDebug(jumpToPhase(controller.state, debug.phase));
      }

      const keyboard = createKeyboard(window, {
        onAction: controller.action,
        onFocusLost: controller.focusLost,
        // The transmission's buttons take Space and Enter while it holds the mission.
        isCapturing: () => !controller.paused && !controller.transmission && !controller.isOver,
      });
      const renderer =
        debug.renderOff || !canvasRef.current
          ? null
          : createMissionRenderer(canvasRef.current, level, {
              ...renderQualityFor(quality, window.devicePixelRatio),
              reducedFlash,
              // The debug parameters measure one value at a time (spec 10.1).
              ...(debug.pixelRatio !== undefined && { pixelRatio: debug.pixelRatio }),
              ...(debug.planetDetail !== undefined && { planetDetail: debug.planetDetail }),
            });
      if (renderer) controller.onEvents((events) => renderer.onEvents(events));

      const missionAudio = audio ? createMissionAudio(audio, level.music) : null;
      missionAudio?.start();
      let stepEvents: GameEvent[] = [];
      controller.onEvents((events) => {
        stepEvents = events;
      });
      controller.onTransmissionEnded(() => latestOnTransmissionSeen.current?.());
      const unsubscribeAudio = controller.subscribe(() => {
        missionAudio?.setPaused(controller.paused);
      });
      controller.onEvents((events) => {
        if (events.some((event) => event.type === 'Exploded')) latestOnExploded.current?.();
      });

      // Reports each ending once, and again after a restart.
      let reported = false;
      const unsubscribeEnding = controller.subscribe(() => {
        const { phase } = controller.state;
        if (phase === 'COMPLETE' || phase === 'FAILED' || phase === 'ABORTED') {
          if (!reported) {
            const run =
              phase === 'COMPLETE'
                ? { result: runResultOf(controller.state), stats: controller.runStats }
                : undefined;
            const { state } = controller;
            latestOnEnded.current(phase, itemsInCargo(state), run, frontierCargo(state));
          }
          reported = true;
        } else {
          reported = false;
        }
      });

      const probe = createDebugProbe();
      let elapsed = 0;
      const loop = createFixedStepLoop({
        stepSeconds: STEP_SECONDS,
        maxSteps: MAX_STEPS_PER_FRAME,
        step: (seconds) => {
          const before = import.meta.env.DEV ? performance.now() : 0;
          controller.step(keyboard.frame(), seconds);
          keyboard.consumePresses();
          if (!controller.paused) {
            missionAudio?.update(controller.state, stepEvents);
            stepEvents = [];
          }
          if (import.meta.env.DEV) recordSample(probe.stepMs, performance.now() - before);
        },
        draw: (alpha) => {
          const seconds = controller.paused ? 0 : elapsed;
          renderer?.draw(controller.state, controller.previous, alpha, seconds);
        },
      });
      const stopFrames = runOnAnimationFrames((seconds) => {
        elapsed = seconds;
        if (import.meta.env.DEV) recordSample(probe.frameMs, seconds * 1000);
        loop.advance(seconds, !controller.paused);
      });

      probe.loadMs = performance.now() - started;
      const removeDebug = import.meta.env.DEV
        ? installDebugApi(controller, keyboard, probe)
        : () => undefined;

      setSession({
        controller,
        store: createHudStore(controller),
        keyboard,
        touch: isTouchDevice(navigator),
      });

      cleanup = () => {
        stopFrames();
        unsubscribeEnding();
        unsubscribeAudio();
        missionAudio?.stop();
        keyboard.dispose();
        renderer?.dispose();
        removeDebug();
      };
    }, 0);

    return () => {
      clearTimeout(timer);
      cleanup();
    };
    // A mission starts once. Unlocked tools can only change when it ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, debug.god, debug.phase, debug.renderOff]);

  return (
    <div className="mission">
      <canvas ref={canvasRef} />
      {session ? (
        <MissionOverlay
          session={session}
          summary={summary}
          reducedFlash={reducedFlash}
          transmission={transmission}
          audio={audio}
          onExit={onExit}
          onReplay={onReplay}
          onNextPlanet={onNextPlanet}
        />
      ) : (
        <div className="mission-loading">{t('app.loading')}</div>
      )}
      {import.meta.env.DEV && debug.perf && <PerfReadout />}
    </div>
  );
}

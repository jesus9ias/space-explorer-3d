import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { SLICE_LEVEL } from '../../content/slice-level';
import { CONSTANTS } from '../../core/constants';
import { applyLoadout } from '../../meta/loadout';
import { createMissionRenderer } from '../../render/mission-renderer';
import { ControlsHelp } from '../../ui/ControlsHelp';
import { MissionHud } from '../../ui/MissionHud';
import { PauseMenu } from '../../ui/PauseMenu';
import { ResultScreen } from '../../ui/ResultScreen';
import { ScreenEffects } from '../../ui/ScreenEffects';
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
import { createKeyboard } from '../input';
import { createMissionController, type MissionController } from '../mission-controller';

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
const MAX_SEED = 2 ** 31;

interface Session {
  controller: MissionController;
  store: HudStore;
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

function MissionOverlay({ session, onExit }: { session: Session; onExit(): void }) {
  const { controller, store } = session;
  const { hud, result, paused, helpOpen } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );

  return (
    <>
      <ScreenEffects
        underwater={hud.underwater}
        entryFading={hud.entryFading}
        damageCount={hud.damageCount}
      />
      <MissionHud view={hud} />
      {paused && !helpOpen && (
        <PauseMenu
          onContinue={controller.resume}
          onRestart={controller.restart}
          onExit={onExit}
          onHelp={() => controller.action('help')}
        />
      )}
      {helpOpen && <ControlsHelp onClose={controller.closeHelp} />}
      {result && <ResultScreen view={result} onRestart={controller.restart} onExit={onExit} />}
    </>
  );
}

export default function MissionScreen({ onExit }: { onExit(): void }) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const debug = import.meta.env.DEV ? readDebugOptions(window.location.search) : NO_DEBUG;

  useEffect(() => {
    let cleanup = () => undefined as void;

    // In a timeout, so that the loading text paints first and a discarded mount builds nothing.
    const timer = setTimeout(() => {
      const started = performance.now();
      const level = SLICE_LEVEL;
      const controller = createMissionController({
        params: applyLoadout(level, [], [], CONSTANTS),
        orbitGod: debug.god,
        nextSeed: () => Math.floor(Math.random() * MAX_SEED),
      });
      if (import.meta.env.DEV && debug.phase) {
        controller.setStateForDebug(jumpToPhase(controller.state, debug.phase));
      }

      const keyboard = createKeyboard(window, {
        onAction: controller.action,
        onFocusLost: controller.focusLost,
        isCapturing: () => !controller.paused && !controller.isOver,
      });
      const renderer =
        debug.renderOff || !canvasRef.current
          ? null
          : createMissionRenderer(canvasRef.current, level);
      if (renderer) controller.onEvents((events) => renderer.onEvents(events));

      const probe = createDebugProbe();
      let elapsed = 0;
      const loop = createFixedStepLoop({
        stepSeconds: STEP_SECONDS,
        maxSteps: MAX_STEPS_PER_FRAME,
        step: (seconds) => {
          const before = import.meta.env.DEV ? performance.now() : 0;
          controller.step(keyboard.frame(), seconds);
          keyboard.consumePresses();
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

      setSession({ controller, store: createHudStore(controller) });

      cleanup = () => {
        stopFrames();
        keyboard.dispose();
        renderer?.dispose();
        removeDebug();
      };
    }, 0);

    return () => {
      clearTimeout(timer);
      cleanup();
    };
  }, [debug.god, debug.phase, debug.renderOff]);

  return (
    <div className="mission">
      <canvas ref={canvasRef} />
      {session ? (
        <MissionOverlay session={session} onExit={onExit} />
      ) : (
        <div className="mission-loading">{t('app.loading')}</div>
      )}
      {import.meta.env.DEV && debug.perf && <PerfReadout />}
    </div>
  );
}

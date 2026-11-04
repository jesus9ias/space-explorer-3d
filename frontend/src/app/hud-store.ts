import type { HudView, ResultView } from '../ui/view-types';
import type { MissionController } from './mission-controller';
import { hudView } from './viewmodels/hud';
import { resultView } from './viewmodels/result';

const REFRESH_MS = 100;

export interface MissionSnapshot {
  hud: HudView;
  result: ResultView | null;
  paused: boolean;
  helpOpen: boolean;
}

export interface HudStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): MissionSnapshot;
}

/** Hands React a new snapshot about 10 times per second, not at 60 Hz (spec 3.7). */
export function createHudStore(controller: MissionController): HudStore {
  const read = (): MissionSnapshot => ({
    hud: hudView(controller.state, {
      message: controller.message,
      damageCount: controller.damageCount,
      laserHeld: controller.laserHeld,
    }),
    result: resultView(controller.state),
    paused: controller.paused,
    helpOpen: controller.helpOpen,
  });

  let snapshot = read();
  const listeners = new Set<() => void>();
  const refresh = () => {
    snapshot = read();
    listeners.forEach((listener) => listener());
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  let unsubscribeController: (() => void) | undefined;

  return {
    subscribe(listener) {
      if (listeners.size === 0) {
        timer = setInterval(refresh, REFRESH_MS);
        unsubscribeController = controller.subscribe(refresh);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          clearInterval(timer);
          unsubscribeController?.();
        }
      };
    },
    getSnapshot: () => snapshot,
  };
}

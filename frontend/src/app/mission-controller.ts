import { CONSTANTS, type GameConstants } from '../core/constants';
import type { GameEvent } from '../core/mission/events';
import { createMission, step as stepMission } from '../core/mission/mission';
import type { MissionParams } from '../core/mission/params';
import type { InputFrame, MissionState } from '../core/mission/types';
import { EMPTY_RUN_STATS, trackRun, type RunStats } from '../meta/achievements';
import type { PromptView } from '../ui/view-types';
import type { KeyAction } from './input';
import { messageForEvent } from './viewmodels/hud';

export interface MissionControllerOptions {
  params: MissionParams;
  constants?: GameConstants;
  /** A restart's departure, shorter than the first one's (spec 5.1). */
  restartDepartureTime?: number;
  orbitGod?: boolean;
  collectedItems?: string[];
  /** Relic drops already in storage (spec 18.6). */
  ownedRelics?: string[];
  nextSeed(): number;
}

export interface MissionController {
  readonly state: MissionState;
  /** The state before the last step, to interpolate the drawing. */
  readonly previous: MissionState;
  readonly paused: boolean;
  readonly helpOpen: boolean;
  readonly message: PromptView | null;
  readonly damageCount: number;
  readonly laserHeld: boolean;
  readonly isOver: boolean;
  /** What this run has done so far, for the achievements. */
  readonly runStats: RunStats;
  step(frame: InputFrame, seconds: number): void;
  pause(): void;
  resume(): void;
  restart(): void;
  closeHelp(): void;
  focusLost(): void;
  action(action: KeyAction): void;
  onEvents(listener: (events: GameEvent[]) => void): void;
  /** Called when something other than the running mission changes. */
  subscribe(listener: () => void): () => void;
  setStateForDebug(state: MissionState): void;
}

const isFinished = (state: MissionState) =>
  state.phase === 'COMPLETE' || state.phase === 'FAILED' || state.phase === 'ABORTED';

export function createMissionController(options: MissionControllerOptions): MissionController {
  const baseConstants = options.constants ?? CONSTANTS;
  const newMission = (constants: GameConstants) =>
    createMission(options.params, {
      orbitSeed: options.nextSeed(),
      collectedItems: options.collectedItems ?? [],
      ownedRelics: options.ownedRelics ?? [],
      orbitGod: options.orbitGod,
      constants,
    });
  const restartConstants: GameConstants = {
    ...baseConstants,
    DEPARTURE_TIME: options.restartDepartureTime ?? baseConstants.DEPARTURE_TIME,
  };

  let state = newMission(baseConstants);
  let previous = state;
  let paused = false;
  let helpOpen = false;
  let message: (PromptView & { until: number }) | null = null;
  let damageCount = 0;
  let laserHeld = false;
  let runStats = EMPTY_RUN_STATS;
  const eventListeners: ((events: GameEvent[]) => void)[] = [];
  const subscribers = new Set<() => void>();
  const notify = () => subscribers.forEach((subscriber) => subscriber());

  const controller: MissionController = {
    get state() {
      return state;
    },
    get previous() {
      return previous;
    },
    get paused() {
      return paused;
    },
    get helpOpen() {
      return helpOpen;
    },
    get message() {
      if (!message || state.time >= message.until) return null;
      return { key: message.key, params: message.params };
    },
    get damageCount() {
      return damageCount;
    },
    get laserHeld() {
      return laserHeld;
    },
    get isOver() {
      return isFinished(state);
    },
    get runStats() {
      return runStats;
    },
    step(frame, seconds) {
      if (paused) return;
      const phaseBefore = state.phase;
      const result = stepMission(state, frame, seconds);
      previous = state;
      state = result.state;
      laserHeld = frame.laser;
      runStats = trackRun(runStats, state, result.events, seconds);
      for (const event of result.events) {
        if (event.type === 'Damaged') damageCount++;
        const timed = messageForEvent(event);
        if (timed) {
          message = { key: timed.key, params: timed.params, until: state.time + timed.seconds };
        }
      }
      if (result.events.length > 0) {
        eventListeners.forEach((listener) => listener(result.events));
      }
      if (state.phase !== phaseBefore) notify();
    },
    pause() {
      if (paused || isFinished(state)) return;
      paused = true;
      notify();
    },
    resume() {
      if (!paused) return;
      paused = false;
      helpOpen = false;
      notify();
    },
    restart() {
      state = newMission(restartConstants);
      previous = state;
      paused = false;
      helpOpen = false;
      message = null;
      laserHeld = false;
      runStats = EMPTY_RUN_STATS;
      notify();
    },
    closeHelp() {
      helpOpen = false;
      notify();
    },
    focusLost() {
      controller.pause();
    },
    action(action) {
      if (action === 'restart') {
        if (isFinished(state)) controller.restart();
        return;
      }
      if (isFinished(state)) return;
      if (action === 'help') {
        paused = true;
        helpOpen = true;
        notify();
        return;
      }
      if (helpOpen) controller.closeHelp();
      else if (paused) controller.resume();
      else controller.pause();
    },
    onEvents(listener) {
      eventListeners.push(listener);
    },
    subscribe(listener) {
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    },
    setStateForDebug(next) {
      state = next;
      previous = next;
      notify();
    },
  };
  return controller;
}

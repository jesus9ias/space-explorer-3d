import type { CinematicKind } from '../content/cinematics';
import { compass } from '../core/tools/tools';
import { groundY } from '../core/terrain/terrain';
import type { InputFrame, MissionState } from '../core/mission/types';
import type { Keyboard } from './input';
import type { MissionController } from './mission-controller';
import { summarizeFrames, type FrameSummary } from './perf-probe';

export interface DebugOptions {
  /** Open the mission directly: ?mission */
  mission: boolean;
  /** Run with no drawing, for tests of the HUD and input: ?render=off */
  renderOff: boolean;
  /** Open this level: ?level=3 */
  level: number | null;
  /** Skip ahead: ?phase=orbit, descent, surface or escape */
  phase: string | null;
  /** No orbit collisions: ?god */
  god: boolean;
  /** Show frame timings: ?perf */
  perf: boolean;
  /** Open the style guide instead of the game: ?styleguide */
  styleGuide: boolean;
  /** Draw at this pixel ratio: ?dpr=1 */
  pixelRatio?: number;
  /** Build the planet with this detail: ?detail=40 */
  planetDetail?: number;
  /**
   * Open a cinematic: ?cinematic=intro, ?cinematic=outro for the congratulations screen, or
   * ?cinematic=final for the final ending
   */
  cinematic?: CinematicKind;
}

export const NO_DEBUG: DebugOptions = {
  mission: false,
  renderOff: false,
  level: null,
  phase: null,
  god: false,
  perf: false,
  styleGuide: false,
};

/** Debug parameters exist only in development builds (spec 10.4). */
export function readDebugOptions(search: string): DebugOptions {
  const params = new URLSearchParams(search);
  const cinematic = params.get('cinematic');
  return {
    mission: params.has('mission') || params.has('phase') || params.has('level'),
    level: params.has('level') ? Number(params.get('level')) : null,
    renderOff: params.get('render') === 'off',
    phase: params.get('phase'),
    god: params.has('god'),
    perf: params.has('perf'),
    styleGuide: params.has('styleguide'),
    ...(params.has('dpr') && { pixelRatio: Number(params.get('dpr')) }),
    ...(params.has('detail') && { planetDetail: Number(params.get('detail')) }),
    ...((cinematic === 'intro' || cinematic === 'outro' || cinematic === 'final') && {
      cinematic,
    }),
  };
}

function jumpToPlanet(state: MissionState): MissionState {
  return {
    ...state,
    orbit: {
      ...state.orbit,
      distance: state.orbit.goal,
      asteroids: [],
      pirates: [],
      fighters: [],
      bolts: [],
    },
  };
}

export function jumpToPhase(state: MissionState, phase: string | null): MissionState {
  const { level } = state.params;
  const c = state.constants;
  switch (phase) {
    case 'orbit':
      return { ...state, phase: 'ORBIT', phaseTime: 0 };
    case 'descent':
      return {
        ...jumpToPlanet(state),
        phase: 'DESCENT',
        phaseTime: 0,
        lander: { ...state.lander, x: 0, y: c.START_ALTITUDE, z: 0, vy: -c.ENTRY_SPEED },
      };
    case 'surface':
    case 'escape':
      return {
        ...jumpToPlanet(state),
        phase: phase === 'surface' ? 'SURFACE' : 'ESCAPE',
        phaseTime: 0,
        escapeArmed: true,
        minerals:
          phase === 'surface'
            ? state.minerals
            : state.minerals.map((mineral) => ({ ...mineral, collected: true })),
        lander: {
          x: 0,
          y: groundY(level, [], 0, 0),
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          parked: true,
        },
      };
    default:
      return state;
  }
}

export interface DebugProbe {
  loadMs: number;
  frameMs: number[];
  stepMs: number[];
}

export function createDebugProbe(): DebugProbe {
  return { loadMs: 0, frameMs: [], stepMs: [] };
}

const PERF_WINDOW = 600;

export function recordSample(samples: number[], value: number): void {
  samples.push(value);
  if (samples.length > PERF_WINDOW) samples.shift();
}

export interface DebugApi {
  state(): MissionState;
  frame(): InputFrame;
  paused(): boolean;
  counts: Record<string, number>;
  setState(change: (state: MissionState) => MissionState): void;
  compass(): ReturnType<typeof compass>;
  perf(): FrameSummary & { loadMs: number; stepAverageMs: number };
}

declare global {
  interface Window {
    dbg?: DebugApi;
    /** Only read under --mode e2e, by the scenarios of the intro (D-27). */
    __e2eAutoIntro?: boolean;
    /** Only read under --mode e2e, by the scenarios of the 3D cinematics (D-47). */
    __e2eCinematics?: boolean;
  }
}

export function installDebugApi(
  controller: MissionController,
  keyboard: Keyboard,
  probe: DebugProbe,
): () => void {
  const counts: Record<string, number> = {};
  controller.onEvents((events) => {
    for (const event of events) counts[event.type] = (counts[event.type] ?? 0) + 1;
  });
  window.dbg = {
    state: () => controller.state,
    frame: () => keyboard.frame(),
    paused: () => controller.paused,
    counts,
    setState: (change) => controller.setStateForDebug(change(controller.state)),
    compass: () => compass(controller.state),
    perf: () => ({
      ...summarizeFrames(probe.frameMs),
      loadMs: probe.loadMs,
      stepAverageMs:
        probe.stepMs.reduce((sum, value) => sum + value, 0) / Math.max(1, probe.stepMs.length),
    }),
  };
  return () => {
    delete window.dbg;
  };
}

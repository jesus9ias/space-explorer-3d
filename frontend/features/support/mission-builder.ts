import type { LevelConfig, ModuleId, SiteType, ToolId } from '../../src/content/types';
import type { GameEvent } from '../../src/core/mission/events';
import { createMission, step } from '../../src/core/mission/mission';
import type { MissionParams } from '../../src/core/mission/params';
import type { InputFrame, MineralState, MissionState } from '../../src/core/mission/types';
import { groundY, seaHeight } from '../../src/core/terrain/terrain';
import { applyLoadout } from '../../src/meta/loadout';
import { createFixtureLevel, FIXTURE_LAKE } from './fixture-level';
import { TEST_CONSTANTS } from './test-constants';

export const DT = 1 / 60;

export const NO_INPUT: InputFrame = {
  moveX: 0,
  moveY: 0,
  thrust: false,
  thrustPressed: false,
  boost: false,
  laser: false,
  radarPressed: false,
};

export const input = (partial: Partial<InputFrame>): InputFrame => ({ ...NO_INPUT, ...partial });

export interface TestMissionOptions {
  level?: Partial<LevelConfig>;
  params?: Partial<MissionParams>;
  unlockedTools?: ToolId[];
  modules?: ModuleId[];
  orbitSeed?: number;
  collectedItems?: string[];
  orbitGod?: boolean;
}

export function newMission(options: TestMissionOptions = {}): MissionState {
  const level = createFixtureLevel(options.level);
  const params = {
    ...applyLoadout(level, options.modules ?? [], options.unlockedTools ?? [], TEST_CONSTANTS),
    ...options.params,
  };
  return createMission(params, {
    orbitSeed: options.orbitSeed ?? 1,
    collectedItems: options.collectedItems ?? [],
    orbitGod: options.orbitGod,
    constants: TEST_CONSTANTS,
  });
}

export interface Run {
  state: MissionState;
  events: GameEvent[];
  history: MissionState[];
}

/** Plays whole steps at 60 Hz. One input frame is held for the whole time. */
export function run(state: MissionState, frame: InputFrame, seconds: number): Run {
  const steps = Math.round(seconds * 60);
  let current = state;
  const events: GameEvent[] = [];
  const history: MissionState[] = [];
  for (let i = 0; i < steps; i++) {
    const result = step(current, frame, DT);
    current = result.state;
    events.push(...result.events);
    history.push(current);
  }
  return { state: current, events, history };
}

export function stepOnce(state: MissionState, frame: InputFrame = NO_INPUT): Run {
  return run(state, frame, 1 / 60);
}

export function runUntil(
  state: MissionState,
  frame: InputFrame,
  done: (state: MissionState) => boolean,
  maxSeconds = 300,
): Run & { seconds: number } {
  let current = state;
  const events: GameEvent[] = [];
  let steps = 0;
  while (!done(current) && steps < maxSeconds * 60) {
    const result = step(current, frame, DT);
    current = result.state;
    events.push(...result.events);
    steps++;
  }
  return { state: current, events, history: [], seconds: steps * DT };
}

type Patch = Partial<Omit<MissionState, 'lander'>> & { lander?: Partial<MissionState['lander']> };

/** A copy of the state with some fields replaced, to set up a scenario. */
export function withState(state: MissionState, patch: Patch): MissionState {
  return { ...state, ...patch, lander: { ...state.lander, ...patch.lander } };
}

export function ground(state: MissionState, x: number, z: number): number {
  return groundY(state.params.level, state.craters, x, z);
}

export function inOrbit(state: MissionState): MissionState {
  return withState(state, { phase: 'ORBIT', phaseTime: 0 });
}

/** In the air at a height above the landing point, in the given phase. */
export function inAir(
  state: MissionState,
  height = 300,
  phase: MissionState['phase'] = 'DESCENT',
): MissionState {
  return withState(state, {
    phase,
    phaseTime: 0,
    lander: { x: 0, y: ground(state, 0, 0) + height, z: 0, vx: 0, vy: 0, vz: 0, parked: false },
  });
}

/** Just above the ground of the landing point, ready to touch down. */
export function justAboveGround(state: MissionState, vy: number, vx = 0): MissionState {
  return withState(inAir(state, 0.01, 'DESCENT'), { lander: { vy, vx } });
}

export function parkedAt(state: MissionState, x = 0, z = 0): MissionState {
  return withState(state, {
    phase: 'SURFACE',
    phaseTime: 0,
    lander: { x, y: ground(state, x, z), z, vx: 0, vy: 0, vz: 0, parked: true },
  });
}

/** Underwater over the fixture's deep lake, a given height above the bed. */
export function inLake(state: MissionState, heightAboveBed = 1): MissionState {
  const { x, z } = FIXTURE_LAKE;
  return withState(state, {
    phase: 'SURFACE',
    phaseTime: 0,
    lander: { x, y: ground(state, x, z) + heightAboveBed, z, vx: 0, vy: 0, vz: 0, parked: false },
  });
}

/** A point at least this high above the liquid, where a long dig stays out of it. */
export function highGround(state: MissionState, height: number): { x: number; z: number } {
  for (let x = -200; x <= 200; x += 5) {
    for (let z = -200; z <= 200; z += 5) {
      if (ground(state, x, z) > seaOf(state) + height) return { x, z };
    }
  }
  throw new Error(`The level has no ground ${height} m above its liquid`);
}

export const seaOf = (state: MissionState): number => seaHeight(state.params.level);

/** A required mineral placed by hand, at the height createMission would give it. */
export function mineralAt(
  state: MissionState,
  type: SiteType,
  x: number,
  z: number,
  id = 'target',
): MineralState {
  const height = ground(state, x, z);
  return {
    id,
    type,
    mineralKind: 'verdanite',
    x,
    y:
      type === 'buried'
        ? height - TEST_CONSTANTS.BURIED_DEPTH
        : height + TEST_CONSTANTS.CRYSTAL_HEIGHT,
    z,
    exposed: type !== 'buried',
    collected: false,
    detected: false,
    beaconTime: 0,
  };
}

export function withMinerals(state: MissionState, minerals: MineralState[]): MissionState {
  return withState(state, { minerals });
}

export function eventsOfType<T extends GameEvent['type']>(
  events: readonly GameEvent[],
  type: T,
): Extract<GameEvent, { type: T }>[] {
  return events.filter((event): event is Extract<GameEvent, { type: T }> => event.type === type);
}

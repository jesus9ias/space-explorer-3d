import type { LevelConfig } from '../../src/content/types';
import type { VarietyConstants } from '../../src/core/constants';
import { createMission } from '../../src/core/mission/mission';
import type { FighterState, MissionState, PirateState } from '../../src/core/mission/types';
import { applyLoadout } from '../../src/meta/loadout';
import { TEST_COMBAT } from './combat-builder';
import { createFixtureLevel } from './fixture-level';
import { inOrbit, withState } from './mission-builder';
import { TEST_CONSTANTS } from './test-constants';

/** The values of spec 19.1 and 19.3, frozen for scenarios and unit tests (D-70). */
export const TEST_VARIETY: VarietyConstants = Object.freeze({
  ASTEROID_KINDS: Object.freeze({
    pebble: {
      scaleMin: 0.5,
      scaleMax: 1.2,
      stretch: 1,
      driftXY: 3,
      crossMin: 0,
      crossMax: 0,
      driftZMin: 10,
      driftZMax: 25,
    },
    rock: {
      scaleMin: 1,
      scaleMax: 5,
      stretch: 1,
      driftXY: 2,
      crossMin: 0,
      crossMax: 0,
      driftZMin: -5,
      driftZMax: 5,
    },
    boulder: {
      scaleMin: 6,
      scaleMax: 9,
      stretch: 1,
      driftXY: 0.8,
      crossMin: 0,
      crossMax: 0,
      driftZMin: -2,
      driftZMax: 2,
    },
    shard: {
      scaleMin: 1,
      scaleMax: 2.2,
      stretch: 3.5,
      driftXY: 2,
      crossMin: 5,
      crossMax: 10,
      driftZMin: -5,
      driftZMax: 5,
    },
  }),
  PIRATE_TURN_RATE: 1.2,
  PIRATE_LEAD_MAX: 1.5,
  PIRATE_BREAK_Z: 30,
  PIRATE_PAIR_AGGRESSION: 0.5,
  PIRATE_PAIR_DELAY: 0.4,
  FIGHTER_TRACK_BOOST: 1.5,
  FIGHTER_COOLDOWN_CUT: 0.3,
  FIGHTER_FAN_AGGRESSION: 0.6,
  FIGHTER_FAN_BOLTS: 3,
  FIGHTER_FAN_SPREAD: 6,
  FIGHTER_DIVE_AGGRESSION: 0.5,
  FIGHTER_DIVE_SPEED: 70,
});

/** A mission in ORBIT on the fixture level with the given orbit, and the frozen values. */
export function varietyOrbit(
  orbit: Partial<LevelConfig['orbit']>,
  options: { seed?: number; god?: boolean } = {},
): MissionState {
  const level = createFixtureLevel({
    region: orbit.fighters ? 2 : 1,
    orbit: { duration: 45, asteroids: 0, pirates: 0, ...orbit },
  });
  return inOrbit(
    createMission(applyLoadout(level, [], [], TEST_CONSTANTS), {
      orbitSeed: options.seed ?? 1,
      collectedItems: [],
      constants: TEST_CONSTANTS,
      combat: TEST_COMBAT,
      variety: TEST_VARIETY,
      orbitGod: options.god ?? false,
    }),
  );
}

export function withPirate(state: MissionState, change: Partial<PirateState>): MissionState {
  const [first, ...rest] = state.orbit.pirates;
  return withState(state, {
    orbit: { ...state.orbit, pirates: [{ ...first!, ...change }, ...rest] },
  });
}

export function withFighter(state: MissionState, change: Partial<FighterState>): MissionState {
  const [first, ...rest] = state.orbit.fighters;
  return withState(state, {
    orbit: { ...state.orbit, fighters: [{ ...first!, ...change }, ...rest] },
  });
}

/** An active pirate this far ahead of the lander's center, flying straight at it. */
export function pirateAhead(state: MissionState, distance: number, speed = 40): MissionState {
  const centerY = state.lander.y + TEST_CONSTANTS.LANDER_CENTER_HEIGHT;
  return withPirate(state, {
    active: true,
    x: state.lander.x,
    y: centerY,
    z: -distance,
    vx: 0,
    vy: 0,
    vz: speed,
    curve: 0,
    life: 1,
    timer: 0,
  });
}

/** A fighter holding ahead of the lander, at its post 4 u right and 3 u up. */
export function fighterHolding(state: MissionState, change: Partial<FighterState> = {}) {
  const centerY = state.lander.y + TEST_CONSTANTS.LANDER_CENTER_HEIGHT;
  return withFighter(state, {
    active: true,
    x: state.lander.x + 4,
    y: centerY + 3,
    z: -TEST_COMBAT.FIGHTER_HOLD_Z,
    postX: 4,
    postY: 3,
    life: 1,
    timer: 0,
    cooldown: 10,
    charge: 0,
    lock: null,
    ...change,
  });
}

/** The angle in radians between two vectors. */
export function angleBetween(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z;
  const lengths = Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
  return Math.acos(Math.min(1, Math.max(-1, dot / (lengths || 1))));
}

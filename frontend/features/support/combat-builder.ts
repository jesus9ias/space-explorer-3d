import type { AlienKind, LevelConfig, RelicId } from '../../src/content/types';
import type { CombatConstants } from '../../src/core/constants';
import { createMission } from '../../src/core/mission/mission';
import type { AlienState, MissionState, RelicState } from '../../src/core/mission/types';
import { lineIsClear } from '../../src/core/terrain/terrain';
import { applyLoadout } from '../../src/meta/loadout';
import { createFixtureLevel } from './fixture-level';
import { ground, withState } from './mission-builder';
import { TEST_CONSTANTS } from './test-constants';

/** The values of spec 18.12, frozen for scenarios and unit tests (D-56). */
export const TEST_COMBAT: CombatConstants = Object.freeze({
  ALIEN_GUARD_RADIUS: 15,
  ALIEN_SHOT_RADIUS: 2,
  ALIEN_CENTER_HEIGHT: 1.5,
  DRONE_HEIGHT: 12,
  DRONE_ORBIT_RADIUS: 20,
  DRONE_ORBIT_RATE: 0.4,
  LOS_STEP: 2,
  LOS_MARGIN: 1.5,
  LASER_RANGE: 45,
  LASER_DPS: 2,
  LASER_FIRE_DRAIN: 1,
  POWER_CELL_LASER: 4,
  LIGHTNING_AIMED_CHANCE: 0.35,
  LIGHTNING_SCATTER: 30,
  LIGHTNING_WARNING: 1.5,
  LIGHTNING_RADIUS: 8,
  ENGINE_FAULT_TIME: 6,
  ENGINE_FAULT_THRUST: 0.5,
  ION_RADAR_FACTOR: 0.6,
  ION_ROUNDING: 50,
  METEOR_RADIUS: 6,
  METEOR_CRATER_DEPTH: 2,
  FIGHTER_SPAWN_Z_MIN: 150,
  FIGHTER_SPAWN_Z_MAX: 250,
  FIGHTER_POST_MIN: 8,
  FIGHTER_SPAWN_XY: 20,
  FIGHTER_HOLD_Z: 90,
  FIGHTER_TRACK_SPEED: 6,
  FIGHTER_COOLDOWN_MIN: 2.5,
  FIGHTER_COOLDOWN_MAX: 4,
  FIGHTER_CHARGE: 1,
  FIGHTER_BOLT_SPEED: 120,
  BOLT_HIT_RADIUS: 0.6,
  FIGHTER_MAX_LIFE: 12,
  ALIEN_KINDS: {
    sentinel: { hp: 2, sight: 60, charge: 1.2, cooldown: 2.5 },
    carrier: { hp: 4, sight: 60, charge: 1.2, cooldown: 3 },
    drone: { hp: 1, sight: 70, charge: 1, cooldown: 2 },
    interceptor: { hp: 1, sight: 120, charge: 1, cooldown: 2.5 },
  },
});

export interface CombatMissionOptions {
  level?: Partial<LevelConfig>;
  ownedRelics?: string[];
}

/** A mission on the fixture level with the frozen combat values. */
export function newCombatMission(options: CombatMissionOptions = {}): MissionState {
  const level = createFixtureLevel({ region: 2, ...options.level });
  return createMission(applyLoadout(level, [], [], TEST_CONSTANTS), {
    orbitSeed: 1,
    collectedItems: [],
    constants: TEST_CONSTANTS,
    combat: TEST_COMBAT,
    ownedRelics: options.ownedRelics ?? [],
  });
}

/** An alien placed by hand, at the height createMission would give it. */
export function alienAt(
  state: MissionState,
  kind: AlienKind,
  x: number,
  z: number,
  extra: Partial<AlienState> = {},
): AlienState {
  const stats = TEST_COMBAT.ALIEN_KINDS[kind];
  const floor = ground(state, x, z);
  const y =
    kind === 'drone'
      ? floor + TEST_COMBAT.DRONE_HEIGHT
      : kind === 'interceptor'
        ? (extra.y ?? 400)
        : floor + TEST_COMBAT.ALIEN_CENTER_HEIGHT;
  return {
    id: `${kind}-${x}-${z}`,
    kind,
    x,
    y,
    z,
    homeX: kind === 'drone' ? x - TEST_COMBAT.DRONE_ORBIT_RADIUS : x,
    homeZ: z,
    angle: 0,
    hp: stats.hp,
    alive: true,
    cooldown: 0,
    charge: 0,
    lock: null,
    drop: null,
    ...extra,
  };
}

export function withAliens(state: MissionState, aliens: AlienState[]): MissionState {
  return withState(state, { aliens });
}

export function relicAt(
  state: MissionState,
  relicId: RelicId,
  x: number,
  z: number,
  id = `fixture.${relicId}`,
): RelicState {
  return { id, relicId, x, y: ground(state, x, z), z, dropped: false, collected: false };
}

/** The lander's center, where aliens aim (spec 18.5). */
export function landerCenter(state: MissionState) {
  return {
    x: state.lander.x,
    y: state.lander.y + TEST_CONSTANTS.LANDER_CENTER_HEIGHT,
    z: state.lander.z,
  };
}

/**
 * A point on dry ground at a given distance from the lander, whose line of sight to the
 * lander is clear or blocked as asked. The fixture's terrain decides where that is.
 */
export function pointInSight(
  state: MissionState,
  distance: number,
  clear: boolean,
): { x: number; z: number } {
  const from = landerCenter(state);
  for (let i = 0; i < 360; i++) {
    const angle = (i / 360) * Math.PI * 2;
    const x = state.lander.x + Math.cos(angle) * distance;
    const z = state.lander.z + Math.sin(angle) * distance;
    const floor = ground(state, x, z);
    if (floor < 2) continue;
    const to = { x, y: floor + TEST_COMBAT.ALIEN_CENTER_HEIGHT, z };
    const seen = lineIsClear(
      state.params.level,
      state.craters,
      from,
      to,
      TEST_COMBAT.LOS_STEP,
      TEST_COMBAT.LOS_MARGIN,
    );
    if (seen === clear) return { x, z };
  }
  throw new Error(`No point ${distance} m away with a ${clear ? 'clear' : 'blocked'} line`);
}

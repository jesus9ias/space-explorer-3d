import { levelById, levelsOfRegion } from '../../src/content/levels';
import type { RelicId } from '../../src/content/types';
import type { BossConstants } from '../../src/core/constants';
import { createMission } from '../../src/core/mission/mission';
import type { MissionState, WarlordState } from '../../src/core/mission/types';
import { lineIsClear } from '../../src/core/terrain/terrain';
import { applyLoadout } from '../../src/meta/loadout';
import { TEST_COMBAT } from './combat-builder';
import { ground, withState } from './mission-builder';
import { TEST_CONSTANTS } from './test-constants';

/** The Warlord's values of spec 18.12, frozen for scenarios and unit tests (D-56). */
export const TEST_BOSS: BossConstants = Object.freeze({
  BOSS_HP: 40,
  BOSS_RADIUS: 6,
  BOSS_ARRIVAL_TIME: 4,
  BOSS_ALTITUDE: 35,
  BOSS_DISTANCE: 70,
  BOSS_SPEED: 4,
  DISRUPTOR_RANGE: 70,
  SHIELD_DOWN_TIME: 8,
  DISRUPTOR_COOLDOWN: 6,
  BOSS_CHARGE: 1.2,
  BOSS_COOLDOWN: 3,
  BOSS_COOLDOWN_ENRAGED: 1.8,
  BOSS_VOLLEY: 3,
  BOSS_SPREAD: 5,
  BOSS_DRONES: 2,
});

export const WARLORD_LEVEL_ID = 24;

/** Every relic drop of Region II whose relic is the one asked for, in level order. */
export function relicDrops(relic: RelicId): string[] {
  return levelsOfRegion(2).flatMap((level) =>
    (level.aliens ?? []).flatMap((alien) =>
      alien.drop && 'relic' in alien.drop && alien.drop.relic === relic
        ? [`${level.slug}.${relic}`]
        : [],
    ),
  );
}

export interface RelicsOwned {
  shards?: number;
  lens?: boolean;
  cells?: number;
}

export function ownedRelics({ shards = 0, lens = false, cells = 0 }: RelicsOwned): string[] {
  return [
    ...relicDrops('disruptor_shard').slice(0, shards),
    ...(lens ? relicDrops('prism_lens') : []),
    ...relicDrops('power_cell').slice(0, cells),
  ];
}

/** A mission on a real level with the frozen values, and these relics in storage. */
export function relicMission(levelId: number, relics: readonly string[] = []): MissionState {
  const level = levelById(levelId);
  return createMission(applyLoadout(level, [], ['turbines', 'laser'], TEST_CONSTANTS, relics), {
    orbitSeed: 1,
    collectedItems: [],
    constants: TEST_CONSTANTS,
    combat: TEST_COMBAT,
    boss: TEST_BOSS,
    ownedRelics: [...relics],
  });
}

/** The Warlord after its descent, with full HP, its shield up and no volley coming. */
export function arrivedWarlord(x: number, y: number, z: number): WarlordState {
  return {
    x,
    y,
    z,
    hp: TEST_BOSS.BOSS_HP,
    alive: true,
    arriving: 0,
    shieldDown: 0,
    disruptorCooldown: 0,
    cooldown: 0,
    charge: 0,
    locks: null,
    enraged: false,
    scattering: false,
  };
}

/** Quiet weather and no aliens, so that only the Warlord acts. */
export function aloneWithWarlord(state: MissionState): MissionState {
  return withState(state, {
    aliens: [],
    weather: { ...state.weather, lightning: null, meteors: null, gust: null, faultTime: 0 },
    minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    phase: 'ESCAPE',
    phaseTime: 0,
  });
}

/** How far the lander may fall while a scenario runs, with a clear line all the way. */
const FALL_ALLOWANCE = 10;
const CLEARANCE = 15;
/** A cooldown that outlasts any scenario. */
const NO_VOLLEY = 1e6;

/**
 * The lander hovering in the air at the Warlord's height, `distance` metres from it, with a
 * clear line between them. The level's terrain decides where that is.
 */
export function hoveringBesideWarlord(state: MissionState, distance: number): MissionState {
  const level = state.params.level;
  const clear = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
    lineIsClear(level, [], a, b, TEST_COMBAT.LOS_STEP, TEST_COMBAT.LOS_MARGIN);
  for (let i = 0; i < 360; i++) {
    const angle = (i / 360) * Math.PI * 2;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const warlordY = ground(state, x, z) + TEST_BOSS.BOSS_ALTITUDE;
    const landerY = warlordY - TEST_CONSTANTS.LANDER_CENTER_HEIGHT;
    if (landerY - ground(state, 0, 0) < CLEARANCE) continue;
    const warlord = { x, y: warlordY, z };
    const high = { x: 0, y: warlordY, z: 0 };
    const low = { x: 0, y: warlordY - FALL_ALLOWANCE, z: 0 };
    if (!clear(high, warlord) || !clear(low, warlord)) continue;
    return withState(state, {
      lander: { x: 0, y: landerY, z: 0, vx: 0, vy: 0, vz: 0, parked: false },
      warlord: { ...arrivedWarlord(x, warlordY, z), cooldown: NO_VOLLEY },
    });
  }
  throw new Error(`No clear line ${distance} m from the landing point`);
}

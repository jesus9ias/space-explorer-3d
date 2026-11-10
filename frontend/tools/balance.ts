import { levelsOfRegion } from '../src/content/levels';
import type { LevelConfig, RelicId, ToolId } from '../src/content/types';
import { relicDropId } from '../src/core/combat/combat';
import type { CombatConstants, GameConstants } from '../src/core/constants';
import { keyInCargo } from '../src/core/mission/escape';
import { playMission, type PilotResult } from './reference-pilot';

const ORBIT_SEED_STEP = 37;
const MIN_FUEL_LEFT_PERCENT = 5;
const MAX_FUEL_LEFT_PERCENT = 60;
/** Levels 1 and 2 teach the game, so they may be generous (spec 6.4). */
const FIRST_LEVEL_WITH_FUEL_CAP = 3;
const LASER_MARGIN = 2;
/** A par time above the pilot's time, but not so far above that it stops mattering. */
const MAX_PAR_OVER_PILOT = 1.5;

export interface ItemReach {
  total: number;
  reached: number;
}

export interface LevelMeasurement {
  levelId: number;
  runs: number;
  completed: number;
  fuelLeftMin: number;
  fuelLeftMax: number;
  pilotSeconds: number;
  lowestBatteryPercent: number;
  freeItems: ItemReach;
  toolItems: ItemReach;
}

function reachOfItems(level: LevelConfig, withRequirement: boolean): ItemReach {
  const wanted = level.items.filter((item) => item.requires.length > 0 === withRequirement);
  if (wanted.length === 0) return { total: 0, reached: 0 };

  const unlockedTools: ToolId[] = withRequirement ? ['turbines', 'laser'] : [];
  const { state } = playMission(level, {
    orbitSeed: 1,
    items: withRequirement ? 'all' : 'free',
    unlockedTools,
  });
  const reached =
    state.phase === 'COMPLETE'
      ? wanted.filter((item) => state.items.find((found) => found.id === item.id)?.collected).length
      : 0;
  return { total: wanted.length, reached };
}

/** Plays a level with the reference pilot, with no modules. */
export function measureLevel(level: LevelConfig, runs: number): LevelMeasurement {
  const results = Array.from({ length: runs }, (_, i) =>
    playMission(level, { orbitSeed: (i + 1) * ORBIT_SEED_STEP }),
  );
  const fuelLeft = results.map((result) => result.fuelLeftPercent);
  return {
    levelId: level.id,
    runs,
    completed: results.filter((result) => result.state.phase === 'COMPLETE').length,
    fuelLeftMin: Math.min(...fuelLeft),
    fuelLeftMax: Math.max(...fuelLeft),
    pilotSeconds: Math.max(...results.map((result) => result.seconds)),
    lowestBatteryPercent: Math.min(...results.map((result) => result.lowestBatteryPercent)),
    freeItems: reachOfItems(level, false),
    toolItems: reachOfItems(level, true),
  };
}

/** The rules of spec 6.4. An empty list means the level meets them. */
export function balanceIssues(
  measurement: LevelMeasurement,
  level: LevelConfig,
  constants: GameConstants,
): string[] {
  const issues: string[] = [];
  const { name } = level;
  const { runs, completed, fuelLeftMin, fuelLeftMax, pilotSeconds, freeItems, toolItems } =
    measurement;

  if (completed !== runs) issues.push(`${name}: completed ${completed} of ${runs} runs`);
  if (fuelLeftMin < MIN_FUEL_LEFT_PERCENT) {
    issues.push(`${name}: too little fuel left, ${fuelLeftMin.toFixed(1)}%`);
  }
  if (level.id >= FIRST_LEVEL_WITH_FUEL_CAP && fuelLeftMax > MAX_FUEL_LEFT_PERCENT) {
    issues.push(`${name}: too much fuel left, ${fuelLeftMax.toFixed(1)}%`);
  }
  if (freeItems.reached !== freeItems.total) {
    issues.push(`${name}: a no-tool item is out of reach`);
  }
  if (toolItems.reached !== toolItems.total) {
    issues.push(`${name}: a tool item is out of reach with the tools unlocked`);
  }

  const digSeconds = (constants.BURIED_DEPTH - constants.EXPOSE_MARGIN) / constants.DIG_RATE;
  const buried = level.minerals.filter((site) => site.type === 'buried').length;
  if (level.laser < LASER_MARGIN * digSeconds * buried) {
    issues.push(`${name}: not enough laser for its buried minerals`);
  }

  if (level.parTime < pilotSeconds || level.parTime > pilotSeconds * MAX_PAR_OVER_PILOT) {
    issues.push(`${name}: par ${level.parTime} s is off for a pilot time of ${pilotSeconds} s`);
  }
  return issues;
}

/** Region II's fuel cap, tighter than section 6.4's (spec 18.10). */
const REGION_TWO_MAX_FUEL_LEFT_PERCENT = 50;
const MIN_HP_LEFT = 1;
/** Power cells that must be enough for the Warlord, with the rest of the relics. */
const ENOUGH_CELLS = 3;

/** How a run against the Warlord ended: with the key home, without it, or not at all. */
export type WarlordOutcome = 'key' | 'no-key' | 'failed';

export interface RegionMeasurement {
  levelId: number;
  runs: number;
  completed: number;
  hpLeftMin: number;
  fuelLeftMin: number;
  fuelLeftMax: number;
  /** The most seconds of fire at aliens in one run. */
  fireSecondsMax: number;
  /** Whether a run with no modules destroyed the relic's alien and picked up the relic. */
  relicTaken: boolean | null;
  /** The boss's level only: runs with every relic, and with only 3 of the power cells. */
  warlord?: { withAll: WarlordOutcome; laserSpent: number; withThreeCells: WarlordOutcome };
}

function relicDrops(relic: RelicId): string[] {
  return levelsOfRegion(2).flatMap((level) =>
    (level.aliens ?? []).flatMap((alien) =>
      alien.drop && 'relic' in alien.drop && alien.drop.relic === relic
        ? [relicDropId(level, relic)]
        : [],
    ),
  );
}

function outcome(result: PilotResult): WarlordOutcome {
  if (result.state.phase !== 'COMPLETE') return 'failed';
  return keyInCargo(result.state) ? 'key' : 'no-key';
}

/** Plays a Region II level with the reference pilot, with no modules (spec 18.10). */
export function measureRegionLevel(level: LevelConfig, runs: number): RegionMeasurement {
  const results = Array.from({ length: runs }, (_, i) =>
    playMission(level, { orbitSeed: (i + 1) * ORBIT_SEED_STEP }),
  );
  const fuelLeft = results.map((result) => result.fuelLeftPercent);
  const hasRelic = (level.aliens ?? []).some((alien) => alien.drop && 'relic' in alien.drop);
  // The pilot tries the relic first, then on its route: either way shows it can be reached.
  const hunts = hasRelic
    ? (['first', 'on-route'] as const).map((relicHunt) =>
        playMission(level, { orbitSeed: 1, relicHunt }),
      )
    : null;
  const measurement: RegionMeasurement = {
    levelId: level.id,
    runs,
    completed: results.filter((result) => result.state.phase === 'COMPLETE').length,
    hpLeftMin: Math.min(...results.map((result) => result.state.hp)),
    fuelLeftMin: Math.min(...fuelLeft),
    fuelLeftMax: Math.max(...fuelLeft),
    fireSecondsMax: Math.max(...results.map((result) => result.fireSeconds)),
    // Reached, destroyed and picked up. Bringing it home may take a fuel module (spec 18.10).
    relicTaken: hunts && hunts.some((hunt) => hunt.state.relics.some((relic) => relic.collected)),
  };
  if (!level.boss) return measurement;

  const fightRelics = [...relicDrops('disruptor_shard'), ...relicDrops('prism_lens')];
  const cells = relicDrops('power_cell');
  const withAll = playMission(level, { orbitSeed: 1, relics: [...fightRelics, ...cells] });
  const withThree = playMission(level, {
    orbitSeed: 1,
    relics: [...fightRelics, ...cells.slice(0, ENOUGH_CELLS)],
  });
  return {
    ...measurement,
    warlord: {
      withAll: outcome(withAll),
      laserSpent: withAll.laserToWarlord,
      withThreeCells: outcome(withThree),
    },
  };
}

/** The rules of spec 18.10. An empty list means the level meets them. */
export function regionBalanceIssues(
  measurement: RegionMeasurement,
  level: LevelConfig,
  constants: GameConstants,
  combat: CombatConstants,
): string[] {
  const issues: string[] = [];
  const { name } = level;
  const { runs, completed, hpLeftMin, fuelLeftMin, fuelLeftMax, fireSecondsMax } = measurement;

  if (completed !== runs) issues.push(`${name}: completed ${completed} of ${runs} runs`);
  if (hpLeftMin < MIN_HP_LEFT) issues.push(`${name}: a run ended with ${hpLeftMin} HP`);
  if (fuelLeftMin < MIN_FUEL_LEFT_PERCENT) {
    issues.push(`${name}: too little fuel left, ${fuelLeftMin.toFixed(1)}%`);
  }
  if (fuelLeftMax > REGION_TWO_MAX_FUEL_LEFT_PERCENT) {
    issues.push(`${name}: too much fuel left, ${fuelLeftMax.toFixed(1)}%`);
  }

  const digSeconds = (constants.BURIED_DEPTH - constants.EXPOSE_MARGIN) / constants.DIG_RATE;
  const buried = level.minerals.filter((site) => site.type === 'buried').length;
  if (level.laser < LASER_MARGIN * digSeconds * buried + fireSecondsMax) {
    issues.push(`${name}: not enough laser for its buried minerals and its aliens`);
  }
  if (measurement.relicTaken === false) {
    issues.push(`${name}: the relic's alien cannot be reached and destroyed with no modules`);
  }

  if (level.boss) {
    const { warlord } = measurement;
    if (!warlord) {
      issues.push(`${name}: the fight against the Warlord was not measured`);
      return issues;
    }
    if (warlord.withAll !== 'key') {
      issues.push(`${name}: with every relic the pilot ends with ${warlord.withAll}`);
    }
    if (level.laser >= warlord.laserSpent) {
      issues.push(`${name}: its own laser defeats the Warlord without power cells`);
    }
    if (warlord.withThreeCells !== 'key') {
      issues.push(
        `${name}: ${ENOUGH_CELLS} power cells (${ENOUGH_CELLS * combat.POWER_CELL_LASER} s) are not enough`,
      );
    }
  }
  return issues;
}

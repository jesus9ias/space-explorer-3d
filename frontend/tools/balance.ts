import type { LevelConfig, ToolId } from '../src/content/types';
import type { GameConstants } from '../src/core/constants';
import { playMission } from './reference-pilot';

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

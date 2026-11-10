import { ACHIEVEMENT_RULES as RULES, type AchievementId } from '../content/achievements';
import { ENDING_LEVEL_ID, LEVELS, levelsOfRegion } from '../content/levels';
import { MODULES } from '../content/modules';
import type { GameEvent } from '../core/mission/events';
import type { MissionState } from '../core/mission/types';
import type { Save } from './save';
import type { RunResult } from './score';

/** What a mission did that its final state no longer shows. */
export interface RunStats {
  softestLanding: number | null;
  mineralExposed: boolean;
  oneShot: boolean;
  underwaterCollected: boolean;
  orbitCollisions: number;
  orbitSeconds: number;
  boostSeconds: number;
  hops: number;
}

export const EMPTY_RUN_STATS: RunStats = Object.freeze({
  softestLanding: null,
  mineralExposed: false,
  oneShot: false,
  underwaterCollected: false,
  orbitCollisions: 0,
  orbitSeconds: 0,
  boostSeconds: 0,
  hops: 0,
});

export interface CompletedRun {
  result: RunResult;
  stats: RunStats;
}

const inOrbit = (source: string) =>
  source === 'asteroid' || source === 'pirate' || source === 'bolt';

/** Adds one step of a mission, given the state after the step. */
export function trackRun(
  stats: RunStats,
  state: MissionState,
  events: readonly GameEvent[],
  seconds: number,
): RunStats {
  const orbiting = state.phase === 'ORBIT';
  // Most steps change nothing here, and this runs 60 times per second.
  if (events.length === 0 && !orbiting) return stats;

  const next = { ...stats };
  if (orbiting) {
    next.orbitSeconds += seconds;
    if (state.boosting) next.boostSeconds += seconds;
  }
  for (const event of events) {
    switch (event.type) {
      case 'Landed':
        next.softestLanding = Math.min(next.softestLanding ?? event.impact, event.impact);
        break;
      case 'LiftedOff':
        next.hops += 1;
        break;
      case 'MineralExposed':
        next.mineralExposed = true;
        if (state.craters.length <= 1) next.oneShot = true;
        break;
      case 'MineralCollected':
        if (event.siteType === 'underwater') next.underwaterCollected = true;
        break;
      case 'Damaged':
      case 'ShieldAbsorbed':
        if (inOrbit(event.source)) next.orbitCollisions += 1;
        break;
      default:
        break;
    }
  }
  return next;
}

export interface CommitContext {
  before: Save;
  after: Save;
  levelId: number;
  items: readonly unknown[];
  /** Conditions about the run itself count only when there is a run to read. */
  run: CompletedRun | undefined;
}

type Condition = (context: CommitContext) => boolean;

const fromRun =
  (condition: (run: CompletedRun, context: CommitContext) => boolean): Condition =>
  (context) =>
    context.run !== undefined && condition(context.run, context);

const hasStars = (save: Save, levelId: number) => save.levels[levelId]?.stars === RULES.MAX_STARS;

/** Spec 7.9. `boom` is missing because explosions do not wait for a commit. */
const AT_COMMIT: Partial<Record<AchievementId, Condition>> = {
  first_steps: ({ levelId }) => levelId === RULES.FIRST_LEVEL_ID,
  feather: fromRun(
    ({ stats }) => stats.softestLanding !== null && stats.softestLanding < RULES.FEATHER_IMPACT,
  ),
  no_scratch: fromRun(({ result }) => result.hpLost === 0),
  three_stars: ({ after }) => LEVELS.some((level) => hasStars(after, level.id)),
  // Region I's 12 levels, as the spec says (18.11 adds all_stars_2).
  all_stars: ({ after }) => levelsOfRegion(1).every((level) => hasStars(after, level.id)),
  fumes: fromRun(({ result }) => result.fuelLeftPercent < RULES.FUMES_PERCENT),
  prospector_a: fromRun(({ stats }) => stats.mineralExposed),
  one_shot: fromRun(({ stats }) => stats.oneShot),
  diver: fromRun(({ stats }) => stats.underwaterCollected),
  dodger: fromRun(
    ({ stats }, { levelId }) =>
      levelId >= RULES.LATE_LEVEL_ID && stats.orbitSeconds > 0 && stats.orbitCollisions === 0,
  ),
  boost: fromRun(
    ({ stats }) =>
      stats.orbitSeconds > 0 && stats.boostSeconds / stats.orbitSeconds >= RULES.BOOST_RATIO,
  ),
  collector: ({ after }) => after.storage.modules.length >= RULES.COLLECTOR_MODULES,
  full_bay: ({ after }) => after.storage.modules.length >= MODULES.length,
  returning: ({ before, levelId, items }) =>
    items.length > 0 && (before.levels[levelId]?.completions ?? 0) > 0,
  no_modules: fromRun(
    (_run, { after, levelId }) => levelId >= RULES.LATE_LEVEL_ID && after.loadout.length === 0,
  ),
  hopper: fromRun(({ stats }) => stats.hops >= RULES.HOPS),
  last_world: ({ levelId }) => levelId === ENDING_LEVEL_ID,
};

/** Every achievement whose condition this commit meets, unlocked already or not. */
export function achievementsEarned(context: CommitContext): AchievementId[] {
  return (Object.entries(AT_COMMIT) as [AchievementId, Condition][])
    .filter(([, condition]) => condition(context))
    .map(([id]) => id);
}

/** An achievement already unlocked keeps its first date. */
export function unlockAchievements(save: Save, ids: readonly string[], date: string): Save {
  const fresh = ids.filter((id) => save.achievements[id] === undefined);
  if (fresh.length === 0) return save;
  return {
    ...save,
    achievements: {
      ...save.achievements,
      ...Object.fromEntries(fresh.map((id) => [id, date])),
    },
  };
}

export function newAchievements(before: Save, after: Save): string[] {
  return Object.keys(after.achievements).filter((id) => before.achievements[id] === undefined);
}

/** Saved at the explosion, even though the run fails (spec 10.2). */
export function recordExplosion(save: Save, date: string): Save {
  const explosions = save.stats.explosions + 1;
  const counted = { ...save, stats: { ...save.stats, explosions } };
  return explosions >= RULES.EXPLOSIONS ? unlockAchievements(counted, ['boom'], date) : counted;
}

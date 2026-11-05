// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { newMission, withState } from '../../../features/support/mission-builder';
import { LEVELS } from '../../content/levels';
import { MODULES } from '../../content/modules';
import type { GameEvent } from '../../core/mission/events';
import {
  achievementsEarned,
  EMPTY_RUN_STATS,
  newAchievements,
  recordExplosion,
  trackRun,
  unlockAchievements,
  type CompletedRun,
  type RunStats,
} from '../achievements';
import { commitMission } from '../progress';
import { createNewSave, type Save } from '../save';
import type { RunResult } from '../score';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });
const TANK = { id: 'verdania.fuel_tank_1', moduleId: 'fuel_tank_1' as const };

const plainResult: RunResult = {
  requiredMinerals: 4,
  itemsInCargo: 0,
  fuelLeftPercent: 40,
  hpLeft: 2,
  hpLost: 1,
  parTime: 180,
  time: 300,
};

const run = (result: Partial<RunResult> = {}, stats: Partial<RunStats> = {}): CompletedRun => ({
  result: { ...plainResult, ...result },
  stats: { ...EMPTY_RUN_STATS, ...stats },
});

function earned({
  save = fresh(),
  levelId = 2,
  items = [],
  completed = run(),
}: {
  save?: Save;
  levelId?: number;
  items?: { id: string; moduleId: (typeof MODULES)[number]['id'] }[];
  /** null is a commit with no run. undefined would take the default above. */
  completed?: CompletedRun | null;
} = {}): string[] {
  const after = commitMission(save, levelId, 'COMPLETE', items, {
    run: completed ?? undefined,
    date: 'today',
  });
  return Object.keys(after.achievements);
}

describe('T-ACH: tracking a run', () => {
  const track = (
    events: GameEvent[],
    patch: Parameters<typeof withState>[1] = {},
    stats = EMPTY_RUN_STATS,
  ) => trackRun(stats, withState(newMission(), patch), events, 0.5);

  it('keeps the softest landing', () => {
    const first = track([{ type: 'Landed', impact: 5, hard: false }]);
    expect(first.softestLanding).toBe(5);
    const second = track([{ type: 'Landed', impact: 1, hard: false }], {}, first);
    expect(second.softestLanding).toBe(1);
    const third = track([{ type: 'Landed', impact: 9, hard: false }], {}, second);
    expect(third.softestLanding).toBe(1);
  });

  it('counts hops', () => {
    expect(track([{ type: 'LiftedOff' }, { type: 'LiftedOff' }]).hops).toBe(2);
  });

  it('notes an exposed mineral, and whether one crater was enough', () => {
    const crater = { x: 0, z: 0, r: 1, depth: 1 };
    const exposed: GameEvent = { type: 'MineralExposed', id: 'm' };
    const single = track([exposed], { craters: [crater] });
    expect(single).toMatchObject({ mineralExposed: true, oneShot: true });
    const double = track([exposed], { craters: [crater, crater] });
    expect(double).toMatchObject({ mineralExposed: true, oneShot: false });
  });

  it('keeps one_shot when digging goes on after the exposure', () => {
    const crater = { x: 0, z: 0, r: 1, depth: 1 };
    const first = track([{ type: 'MineralExposed', id: 'm' }], { craters: [crater] });
    expect(track([], { craters: [crater, crater] }, first).oneShot).toBe(true);
  });

  it('notes an underwater mineral, but not others', () => {
    const collect = (siteType: 'surface' | 'underwater'): GameEvent => ({
      type: 'MineralCollected',
      id: 'm',
      siteType,
    });
    expect(track([collect('surface')]).underwaterCollected).toBe(false);
    expect(track([collect('underwater')]).underwaterCollected).toBe(true);
  });

  it('counts collisions in orbit, including absorbed ones, but not a hard landing', () => {
    const stats = track([
      { type: 'Damaged', source: 'asteroid', hp: 2 },
      { type: 'ShieldAbsorbed', source: 'pirate', charges: 0 },
      { type: 'Damaged', source: 'landing', hp: 1 },
    ]);
    expect(stats.orbitCollisions).toBe(2);
  });

  it('measures time in orbit and time boosting, only in orbit', () => {
    const boosting = track([], { phase: 'ORBIT', boosting: true });
    expect(boosting).toMatchObject({ orbitSeconds: 0.5, boostSeconds: 0.5 });
    const coasting = track([], { phase: 'ORBIT', boosting: false });
    expect(coasting).toMatchObject({ orbitSeconds: 0.5, boostSeconds: 0 });
    const elsewhere = track([], { phase: 'SURFACE', boosting: true });
    expect(elsewhere).toMatchObject({ orbitSeconds: 0, boostSeconds: 0 });
  });

  it('does not mutate the stats it is given', () => {
    const copy = structuredClone(EMPTY_RUN_STATS);
    track([{ type: 'LiftedOff' }]);
    expect(EMPTY_RUN_STATS).toEqual(copy);
  });
});

describe('T-ACH: every achievement', () => {
  it('first_steps: only on level 1', () => {
    expect(earned({ levelId: 1 })).toContain('first_steps');
    expect(earned({ levelId: 2 })).not.toContain('first_steps');
  });

  it('feather: a landing under 2 m/s', () => {
    expect(earned({ completed: run({}, { softestLanding: 1.9 }) })).toContain('feather');
    expect(earned({ completed: run({}, { softestLanding: 2 }) })).not.toContain('feather');
    expect(earned({ completed: run({}, { softestLanding: null }) })).not.toContain('feather');
  });

  it('no_scratch: no HP lost', () => {
    expect(earned({ completed: run({ hpLost: 0 }) })).toContain('no_scratch');
    expect(earned({ completed: run({ hpLost: 1 }) })).not.toContain('no_scratch');
  });

  it('three_stars: 3 stars on this run', () => {
    expect(earned({ completed: run({ hpLost: 0, time: 100 }) })).toContain('three_stars');
    expect(earned({ completed: run({ hpLost: 0, time: 200 }) })).not.toContain('three_stars');
  });

  it('all_stars: 3 stars on all 12 levels', () => {
    const stars = (count: number) =>
      Object.fromEntries(
        LEVELS.map((level) => [
          level.id,
          { completions: 1, bestScore: 1, bestTime: 1, stars: level.id === 2 ? 0 : count },
        ]),
      );
    const best = run({ hpLost: 0, time: 100 });
    expect(earned({ save: { ...fresh(), levels: stars(3) }, completed: best })).toContain(
      'all_stars',
    );
    expect(earned({ save: { ...fresh(), levels: stars(2) }, completed: best })).not.toContain(
      'all_stars',
    );
  });

  it('fumes: under 3% fuel', () => {
    expect(earned({ completed: run({ fuelLeftPercent: 2.9 }) })).toContain('fumes');
    expect(earned({ completed: run({ fuelLeftPercent: 3 }) })).not.toContain('fumes');
  });

  it('prospector_a: a buried mineral exposed', () => {
    expect(earned({ completed: run({}, { mineralExposed: true }) })).toContain('prospector_a');
    expect(earned()).not.toContain('prospector_a');
  });

  it('one_shot: exposed with one crater', () => {
    expect(earned({ completed: run({}, { oneShot: true }) })).toContain('one_shot');
    expect(earned()).not.toContain('one_shot');
  });

  it('diver: an underwater mineral', () => {
    expect(earned({ completed: run({}, { underwaterCollected: true }) })).toContain('diver');
    expect(earned()).not.toContain('diver');
  });

  it('dodger: no collision, from level 6 on', () => {
    const clean = run({}, { orbitSeconds: 40 });
    const hit = run({}, { orbitSeconds: 40, orbitCollisions: 1 });
    expect(earned({ levelId: 6, completed: clean })).toContain('dodger');
    expect(earned({ levelId: 5, completed: clean })).not.toContain('dodger');
    expect(earned({ levelId: 6, completed: hit })).not.toContain('dodger');
  });

  it('dodger: needs an orbit to have been flown', () => {
    expect(earned({ levelId: 6, completed: run({}, { orbitSeconds: 0 }) })).not.toContain('dodger');
  });

  it('boost: at least 80% of the orbit', () => {
    const at = (boostSeconds: number) => run({}, { orbitSeconds: 100, boostSeconds });
    expect(earned({ completed: at(80) })).toContain('boost');
    expect(earned({ completed: at(79) })).not.toContain('boost');
    expect(earned({ completed: at(0) })).not.toContain('boost');
    expect(earned({ completed: run({}, { orbitSeconds: 0 }) })).not.toContain('boost');
  });

  it('collector: 6 modules', () => {
    const owning = (count: number) => {
      const save = fresh();
      const modules = MODULES.slice(0, count).map((module) => module.id);
      return { ...save, storage: { ...save.storage, modules } };
    };
    expect(earned({ save: owning(6) })).toContain('collector');
    expect(earned({ save: owning(5) })).not.toContain('collector');
  });

  it('full_bay: all 12 modules', () => {
    const owning = (count: number) => {
      const save = fresh();
      const modules = MODULES.slice(0, count).map((module) => module.id);
      return { ...save, storage: { ...save.storage, modules } };
    };
    expect(earned({ save: owning(12) })).toContain('full_bay');
    expect(earned({ save: owning(11) })).not.toContain('full_bay');
  });

  it('counts a module committed by this very mission', () => {
    const save = fresh();
    const modules = MODULES.slice(1, 6).map((module) => module.id);
    const five = { ...save, storage: { ...save.storage, modules } };
    expect(earned({ save: five, levelId: 1, items: [TANK] })).toContain('collector');
  });

  it('returning: an item on a level completed before', () => {
    const played = commitMission(fresh(), 1, 'COMPLETE');
    expect(earned({ save: played, levelId: 1, items: [TANK] })).toContain('returning');
    expect(earned({ save: played, levelId: 1 })).not.toContain('returning');
    expect(earned({ levelId: 1, items: [TANK] })).not.toContain('returning');
  });

  it('no_modules: an empty loadout, from level 6 on', () => {
    expect(earned({ levelId: 6 })).toContain('no_modules');
    expect(earned({ levelId: 5 })).not.toContain('no_modules');
    const equipped: Save = { ...fresh(), loadout: ['gyro'] };
    expect(earned({ save: equipped, levelId: 6 })).not.toContain('no_modules');
  });

  it('hopper: 20 hops', () => {
    expect(earned({ completed: run({}, { hops: 20 }) })).toContain('hopper');
    expect(earned({ completed: run({}, { hops: 19 }) })).not.toContain('hopper');
  });

  it('boom: 10 explosions, across failed runs', () => {
    const at = (explosions: number) => ({ ...fresh(), stats: { explosions } });
    expect(recordExplosion(at(9), 'today').achievements.boom).toBe('today');
    expect(recordExplosion(at(8), 'today').achievements.boom).toBeUndefined();
  });

  it('last_world: level 12', () => {
    expect(earned({ levelId: 12 })).toContain('last_world');
    expect(earned({ levelId: 11 })).not.toContain('last_world');
  });

  it('never grants a condition of the run to a commit with no run', () => {
    expect(earned({ levelId: 6, completed: null })).toEqual([]);
  });

  it('still grants what the save alone shows to a commit with no run', () => {
    expect(earned({ levelId: 1, completed: null })).toEqual(['first_steps']);
  });
});

describe('T-ACH: unlocking', () => {
  it('keeps the first date of an achievement already unlocked', () => {
    const save = { ...fresh(), achievements: { first_steps: 'long ago' } };
    const after = commitMission(save, 1, 'COMPLETE', [], { date: 'today' });
    expect(after.achievements.first_steps).toBe('long ago');
  });

  it('adds new ones with the date', () => {
    expect(unlockAchievements(fresh(), ['boom'], 'today').achievements).toEqual({ boom: 'today' });
  });

  it('reports only those that are new', () => {
    const before = { ...fresh(), achievements: { first_steps: 'long ago' } };
    const after = { ...fresh(), achievements: { first_steps: 'long ago', boom: 'today' } };
    expect(newAchievements(before, after)).toEqual(['boom']);
  });

  it('computes the same result without going through a commit', () => {
    const before = fresh();
    const after = commitMission(before, 1, 'COMPLETE');
    expect(achievementsEarned({ before, after, levelId: 1, items: [], run: undefined })).toEqual([
      'first_steps',
    ]);
  });
});

describe('T-ACH: failed runs', () => {
  it.each(['FAILED', 'ABORTED'] as const)('%s grants nothing', (ending) => {
    const save = fresh();
    const completed = run({ hpLost: 0 }, { softestLanding: 1 });
    expect(commitMission(save, 1, ending, [], { run: completed, date: 'today' })).toBe(save);
  });
});

describe('T-ACH: explosions', () => {
  it('adds one to the counter', () => {
    expect(recordExplosion(fresh(), 'today').stats.explosions).toBe(1);
  });

  it('writes nothing else', () => {
    const save = fresh();
    expect(recordExplosion(save, 'today')).toEqual({ ...save, stats: { explosions: 1 } });
  });

  it('keeps the first date of boom', () => {
    const save = {
      ...fresh(),
      stats: { explosions: 10 },
      achievements: { boom: 'long ago' },
    };
    expect(recordExplosion(save, 'today').achievements.boom).toBe('long ago');
  });
});

describe('T-ACH: a commit with a run', () => {
  const completed = run({ hpLost: 0, time: 100, hpLeft: 3 });

  it('records score, stars and top run in the same save', () => {
    const after = commitMission(fresh(), 1, 'COMPLETE', [], { run: completed, date: '2026-11-05' });
    expect(after.levels[1]).toMatchObject({ completions: 1, stars: 3, bestTime: 100 });
    expect(after.levels[1]?.bestScore).toBeGreaterThan(0);
    expect(after.topRuns).toHaveLength(1);
    expect(after.topRuns[0]?.date).toBe('2026-11-05');
  });

  it('leaves the records alone with no run', () => {
    const after = commitMission(fresh(), 1, 'COMPLETE');
    expect(after.levels[1]).toEqual({ completions: 1, bestScore: 0, bestTime: 0, stars: 0 });
    expect(after.topRuns).toEqual([]);
  });
});

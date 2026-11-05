// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../../content/achievements';
import { EMPTY_RUN_STATS } from '../../../meta/achievements';
import { commitMission } from '../../../meta/progress';
import { createNewSave, type Save } from '../../../meta/save';
import type { RunResult } from '../../../meta/score';
import { achievementsView, completeSummaryView, leaderboardView } from '../score';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });
const DATE = '2026-11-05';
const TANK = { id: 'verdania.fuel_tank_1', moduleId: 'fuel_tank_1' as const };

const result: RunResult = {
  requiredMinerals: 4,
  itemsInCargo: 1,
  fuelLeftPercent: 40.4,
  hpLeft: 3,
  hpLost: 0,
  parTime: 180,
  time: 150.4,
};

function summaryOf(before: Save, levelId = 1, items = [TANK], run = result) {
  const after = commitMission(before, levelId, 'COMPLETE', items, {
    run: { result: run, stats: EMPTY_RUN_STATS },
    date: DATE,
  });
  return completeSummaryView(before, after, levelId, items, run);
}

describe('T-VM: completeSummaryView', () => {
  it('lists each score component with what it counted', () => {
    const { rows, total } = summaryOf(fresh());
    expect(rows.map((row) => row.key)).toEqual(['base', 'minerals', 'items', 'fuel', 'hp', 'time']);
    expect(rows.find((row) => row.key === 'minerals')).toEqual({
      key: 'minerals',
      value: 4,
      points: 600,
    });
    expect(rows.find((row) => row.key === 'fuel')?.value).toBe(40);
    expect(rows.find((row) => row.key === 'time')?.value).toBe(30);
    expect(rows.reduce((sum, row) => sum + row.points, 0)).toBe(total);
  });

  it('shows no time under par when over it', () => {
    const { rows } = summaryOf(fresh(), 1, [TANK], { ...result, time: 500 });
    expect(rows.find((row) => row.key === 'time')).toMatchObject({ value: 0, points: 0 });
  });

  it('gives the stars of this run', () => {
    expect(summaryOf(fresh()).stars).toBe(3);
  });

  it('marks everything as a record on the first run', () => {
    expect(summaryOf(fresh()).records).toEqual({
      score: true,
      time: true,
      stars: true,
      topRank: 1,
    });
  });

  it('marks only what was beaten', () => {
    const before = {
      ...fresh(),
      levels: { 1: { completions: 1, bestScore: 99999, bestTime: 200, stars: 3 } },
    };
    expect(summaryOf(before).records).toEqual({
      score: false,
      time: true,
      stars: false,
      topRank: 1,
    });
  });

  it('gives no rank to a run outside the top runs', () => {
    const topRuns = Array.from({ length: 10 }, () => ({
      score: 99999,
      levelId: 1,
      time: 100,
      date: DATE,
      player: 'Explorer',
    }));
    expect(summaryOf({ ...fresh(), topRuns }).records.topRank).toBe(null);
  });

  it('lists minerals and items committed, achievements earned and tools unlocked', () => {
    const summary = summaryOf(fresh(), 3, [TANK]);
    expect(summary.minerals).toEqual([{ kind: 'cryolite', amount: expect.any(Number) }]);
    expect(summary.modules).toEqual(['fuel_tank_1']);
    expect(summary.achievements).toContain('three_stars');
    expect([...summary.tools].sort()).toEqual(['laser', 'turbines']);
  });

  it('does not repeat what was already owned', () => {
    const played = commitMission(fresh(), 3, 'COMPLETE', [TANK], { date: DATE });
    const summary = summaryOf(played, 3, []);
    expect(summary.tools).toEqual([]);
    expect(summary.modules).toEqual([]);
    expect(summary.achievements).not.toContain('first_steps');
  });

  it('does not list an item already in storage as new', () => {
    const played = commitMission(fresh(), 1, 'COMPLETE', [TANK], { date: DATE });
    expect(summaryOf(played, 1, [TANK]).modules).toEqual([]);
  });
});

describe('T-VM: leaderboardView', () => {
  const save: Save = {
    ...fresh(),
    levels: {
      2: { completions: 1, bestScore: 3000, bestTime: 200.4, stars: 1 },
      1: { completions: 2, bestScore: 2450, bestTime: 150.2, stars: 2 },
      3: { completions: 0, bestScore: 0, bestTime: 0, stars: 0 },
    },
    topRuns: [{ score: 3000, levelId: 2, time: 200.4, date: '2026-11-04', player: 'Ana' }],
  };

  it('lists completed levels in campaign order, with no id on show', () => {
    expect(leaderboardView(save).levels).toEqual([
      { slug: 'verdania', planet: 'Verdania', bestScore: 2450, bestTime: 150, stars: 2 },
      { slug: 'ferrum', planet: 'Ferrum', bestScore: 3000, bestTime: 200, stars: 1 },
    ]);
  });

  it('gives top runs a rank and a planet name', () => {
    expect(leaderboardView(save).topRuns).toEqual([
      { rank: 1, score: 3000, planet: 'Ferrum', time: 200, date: '2026-11-04', player: 'Ana' },
    ]);
  });

  it('adds up the campaign total', () => {
    expect(leaderboardView(save).campaignTotal).toBe(5450);
  });

  it('is empty on a new save', () => {
    expect(leaderboardView(fresh())).toEqual({ levels: [], topRuns: [], campaignTotal: 0 });
  });
});

describe('T-VM: achievementsView', () => {
  it('lists every achievement', () => {
    const view = achievementsView(fresh());
    expect(view.items.map((item) => item.id)).toEqual(ACHIEVEMENTS.map((a) => a.id));
    expect(view.total).toBe(18);
    expect(view.earned).toBe(0);
  });

  it('conceals a hidden one until it is earned', () => {
    const locked = achievementsView(fresh()).items.find((item) => item.id === 'hopper');
    expect(locked).toEqual({ id: 'hopper', concealed: true, date: null });
    const save = { ...fresh(), achievements: { hopper: DATE } };
    const earned = achievementsView(save).items.find((item) => item.id === 'hopper');
    expect(earned).toEqual({ id: 'hopper', concealed: false, date: DATE });
  });

  it('shows the others while locked', () => {
    const item = achievementsView(fresh()).items.find((entry) => entry.id === 'feather');
    expect(item).toEqual({ id: 'feather', concealed: false, date: null });
  });

  it('ignores unknown ids in the save', () => {
    const view = achievementsView({ ...fresh(), achievements: { warp: DATE, feather: DATE } });
    expect(view.earned).toBe(1);
  });
});

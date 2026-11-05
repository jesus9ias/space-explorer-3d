// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { newMission, withState } from '../../../features/support/mission-builder';
import { createNewSave, type TopRun } from '../save';
import {
  campaignTotal,
  recordRun,
  runResultOf,
  scoreBreakdown,
  starsFor,
  type RunResult,
} from '../score';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

const verdaniaExample: RunResult = {
  requiredMinerals: 2,
  itemsInCargo: 1,
  fuelLeftPercent: 40,
  hpLeft: 3,
  hpLost: 0,
  parTime: 180,
  time: 150,
};

const recorded = { score: 2500, time: 100, stars: 2, date: '2026-11-05' };

describe('T-SCORE: formula', () => {
  it('matches the example of spec 7.7', () => {
    expect(scoreBreakdown(verdaniaExample)).toEqual({
      base: 1000,
      minerals: 300,
      items: 200,
      fuel: 200,
      hp: 600,
      time: 150,
      total: 2450,
    });
  });

  it('gives no bonus and no penalty past par', () => {
    const late = scoreBreakdown({ ...verdaniaExample, time: 240 });
    expect(late.time).toBe(0);
    expect(late.total).toBe(2300);
  });

  it('gives no time bonus exactly at par', () => {
    expect(scoreBreakdown({ ...verdaniaExample, time: 180 }).time).toBe(0);
  });

  it('rounds the total down', () => {
    const run = { ...verdaniaExample, fuelLeftPercent: 40.05, time: 150.03 };
    // 200.25 + 149.85 = 350.1 of fractional bonus.
    expect(scoreBreakdown(run).total).toBe(2450);
  });

  it('has rows that always add up to the total', () => {
    const run = { ...verdaniaExample, fuelLeftPercent: 40.15, time: 150.05 };
    const { total, ...rows } = scoreBreakdown(run);
    expect(Object.values(rows).reduce((sum, value) => sum + value, 0)).toBe(total);
    expect(Object.values(rows).every(Number.isInteger)).toBe(true);
  });
});

describe('T-SCORE: stars', () => {
  it.each([
    ['over par, no HP lost', 181, 0, 1],
    ['exactly at par, HP lost', 180, 1, 2],
    ['under par, HP lost', 150, 2, 2],
    ['exactly at par, no HP lost', 180, 0, 3],
    ['under par, no HP lost', 150, 0, 3],
    ['over par, HP lost', 200, 2, 1],
  ])('%s', (_name, time, hpLost, stars) => {
    expect(starsFor({ ...verdaniaExample, time, hpLost })).toBe(stars);
  });
});

describe('T-SCORE: the result of a mission', () => {
  it('reads what the formula needs from the mission', () => {
    const state = newMission();
    const result = runResultOf(
      withState(state, {
        time: 90,
        fuel: state.params.fuel / 2,
        hp: state.params.hp - 1,
        items: [
          {
            id: 'i',
            moduleId: 'gyro',
            type: 'surface',
            requires: [],
            x: 0,
            y: 0,
            z: 0,
            exposed: true,
            collected: true,
            beaconTime: 0,
          },
        ],
      }),
    );
    expect(result).toEqual({
      requiredMinerals: state.minerals.length,
      itemsInCargo: 1,
      fuelLeftPercent: 50,
      hpLeft: state.params.hp - 1,
      hpLost: 1,
      parTime: state.params.level.parTime,
      time: 90,
    });
  });

  it('measures fuel against the effective maximum of the mission', () => {
    const state = newMission({ modules: ['fuel_tank_1'] });
    const result = runResultOf(withState(state, { fuel: state.params.fuel }));
    expect(result.fuelLeftPercent).toBe(100);
  });

  it('does not count HP lost below zero or hull plating as a loss', () => {
    const state = newMission({ modules: ['hull_plating'] });
    expect(runResultOf(state).hpLost).toBe(0);
    expect(runResultOf(state).hpLeft).toBe(state.params.hp);
  });
});

describe('T-SCORE: best results', () => {
  const withRecord = (bestScore: number, bestTime: number, stars: number) => ({
    ...fresh(),
    levels: { 1: { completions: 1, bestScore, bestTime, stars } },
  });

  it('sets all three on the first run', () => {
    const { levels } = recordRun(fresh(), 1, recorded);
    expect(levels[1]).toEqual({ completions: 0, bestScore: 2500, bestTime: 100, stars: 2 });
  });

  it('updates each one only when beaten, from different runs', () => {
    const { levels } = recordRun(withRecord(3000, 100, 3), 1, {
      ...recorded,
      score: 2500,
      time: 90,
      stars: 1,
    });
    expect(levels[1]).toMatchObject({ bestScore: 3000, bestTime: 90, stars: 3 });
  });

  it('keeps the score when it ties, and takes a higher one', () => {
    const save = withRecord(3000, 100, 1);
    expect(recordRun(save, 1, { ...recorded, score: 3000 }).levels[1]?.bestScore).toBe(3000);
    expect(recordRun(save, 1, { ...recorded, score: 3001 }).levels[1]?.bestScore).toBe(3001);
  });

  it('does not take a slower time', () => {
    const save = withRecord(3000, 100, 1);
    expect(recordRun(save, 1, { ...recorded, time: 101 }).levels[1]?.bestTime).toBe(100);
  });

  it('treats a best time of 0 as no time yet, for saves from before scoring', () => {
    const save = withRecord(0, 0, 0);
    expect(recordRun(save, 1, recorded).levels[1]?.bestTime).toBe(100);
  });

  it('leaves other levels alone, and does not mutate the save', () => {
    const save = withRecord(3000, 100, 1);
    const copy = structuredClone(save);
    const next = recordRun(save, 2, recorded);
    expect(save).toEqual(copy);
    expect(next.levels[1]).toEqual(save.levels[1]);
  });
});

describe('T-SCORE: top runs', () => {
  const run = (score: number, date = '2026-01-01'): TopRun => ({
    score,
    levelId: 1,
    time: 100,
    date,
    player: 'Explorer',
  });
  const withRuns = (scores: number[]) => ({ ...fresh(), topRuns: scores.map((s) => run(s)) });
  const ten = [3000, 2900, 2800, 2700, 2600, 2500, 2400, 2300, 2200, 2000];

  it('records the player name, the planet, the time and the date', () => {
    const save = { ...fresh(), settings: { ...fresh().settings, playerName: 'Ana' } };
    expect(recordRun(save, 3, { ...recorded, time: 88 }).topRuns).toEqual([
      { score: 2500, levelId: 3, time: 88, date: '2026-11-05', player: 'Ana' },
    ]);
  });

  it('orders by score, highest first', () => {
    const { topRuns } = recordRun(withRuns([3000, 2000]), 1, recorded);
    expect(topRuns.map((entry) => entry.score)).toEqual([3000, 2500, 2000]);
  });

  it('drops the lowest when there are more than 10', () => {
    const { topRuns } = recordRun(withRuns(ten), 1, { ...recorded, score: 2100 });
    expect(topRuns).toHaveLength(10);
    expect(topRuns.map((entry) => entry.score)).not.toContain(2000);
    expect(topRuns.map((entry) => entry.score)).toContain(2100);
  });

  it('leaves out a run below the 10 best', () => {
    const { topRuns } = recordRun(withRuns(ten), 1, { ...recorded, score: 1000 });
    expect(topRuns.map((entry) => entry.score)).toEqual(ten);
  });

  it('keeps the older run ahead on a tie', () => {
    const { topRuns } = recordRun(withRuns([2500]), 1, recorded);
    expect(topRuns.map((entry) => entry.date)).toEqual(['2026-01-01', '2026-11-05']);
  });

  it('keeps the older run when a tie falls off the end', () => {
    const { topRuns } = recordRun(withRuns(ten), 1, { ...recorded, score: 2000 });
    expect(topRuns[9]?.date).toBe('2026-01-01');
  });
});

describe('T-SCORE: campaign total', () => {
  it('is 0 on a new save', () => {
    expect(campaignTotal(fresh())).toBe(0);
  });

  it('adds the best score of each level', () => {
    const levels = {
      1: { completions: 1, bestScore: 2000, bestTime: 100, stars: 1 },
      2: { completions: 4, bestScore: 3000, bestTime: 100, stars: 1 },
    };
    expect(campaignTotal({ ...fresh(), levels })).toBe(5000);
  });
});

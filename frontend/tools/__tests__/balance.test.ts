// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { levelById } from '../../src/content/levels';
import { CONSTANTS } from '../../src/core/constants';
import { balanceIssues, measureLevel, type LevelMeasurement } from '../balance';
import { playMission } from '../reference-pilot';

const good: LevelMeasurement = {
  levelId: 3,
  runs: 20,
  completed: 20,
  fuelLeftMin: 20,
  fuelLeftMax: 40,
  pilotSeconds: 130,
  lowestBatteryPercent: 50,
  freeItems: { total: 1, reached: 1 },
  toolItems: { total: 1, reached: 1 },
};
const glacius = levelById(3);
const issuesOf = (changes: Partial<LevelMeasurement>, levelId = 3) =>
  balanceIssues({ ...good, levelId, ...changes }, levelById(levelId), CONSTANTS);

describe('balanceIssues: the rules of spec 6.4', () => {
  it('finds nothing wrong with a good measurement', () => {
    expect(balanceIssues(good, { ...glacius, parTime: 160 }, CONSTANTS)).toEqual([]);
  });

  it('wants every seed completed', () => {
    expect(issuesOf({ completed: 19 }).join()).toMatch(/19 of 20/);
  });

  it('wants at least 5% of fuel left', () => {
    expect(issuesOf({ fuelLeftMin: 4.9 }).join()).toMatch(/too little fuel/);
    expect(issuesOf({ fuelLeftMin: 5 }).join()).not.toMatch(/too little fuel/);
  });

  it('wants at most 60% of fuel left from level 3 on', () => {
    expect(issuesOf({ fuelLeftMax: 60.1 }).join()).toMatch(/too much fuel/);
    expect(issuesOf({ fuelLeftMax: 60 }).join()).not.toMatch(/too much fuel/);
  });

  it('allows more fuel left on levels 1 and 2', () => {
    expect(issuesOf({ fuelLeftMax: 75 }, 2).join()).not.toMatch(/too much fuel/);
  });

  it('wants every item with no requirement reachable', () => {
    expect(issuesOf({ freeItems: { total: 1, reached: 0 } }).join()).toMatch(/no-tool item/);
  });

  it('wants every item with a requirement reachable once the tools are unlocked', () => {
    expect(issuesOf({ toolItems: { total: 1, reached: 0 } }).join()).toMatch(/tool item/);
  });

  it('wants laser charge for twice the digging of the buried minerals', () => {
    const level = { ...glacius, laser: 3 };
    expect(balanceIssues(good, level, CONSTANTS).join()).toMatch(/laser/);
  });

  it('wants a par time the pilot can beat, without being a gift', () => {
    const at = (parTime: number) => balanceIssues(good, { ...glacius, parTime }, CONSTANTS).join();
    expect(at(120)).toMatch(/par/);
    expect(at(200)).toMatch(/par/);
    expect(at(160)).not.toMatch(/par/);
  });
});

describe('measureLevel', () => {
  it('plays a level on the seeds it is given, and reports what happened', () => {
    const result = measureLevel(levelById(1), 3);
    expect(result).toMatchObject({ levelId: 1, runs: 3, completed: 3 });
    expect(result.fuelLeftMin).toBeGreaterThan(0);
    expect(result.fuelLeftMax).toBeLessThanOrEqual(100);
    expect(result.pilotSeconds).toBeGreaterThan(30);
  });

  it('checks the items of a level', () => {
    expect(measureLevel(levelById(1), 1)).toMatchObject({
      freeItems: { total: 1, reached: 1 },
      toolItems: { total: 1, reached: 1 },
    });
  });

  it('reports no items on a level with none', () => {
    expect(measureLevel(levelById(12), 1)).toMatchObject({
      freeItems: { total: 0, reached: 0 },
      toolItems: { total: 0, reached: 0 },
    });
  });
});

describe('reference pilot: items', () => {
  it('leaves items alone unless asked', () => {
    const { state } = playMission(levelById(1), { orbitSeed: 1 });
    expect(state.items.some((item) => item.collected)).toBe(false);
  });

  it('collects the items with no requirement, and still completes', () => {
    const { state } = playMission(levelById(1), { orbitSeed: 1, items: 'free' });
    expect(state.phase).toBe('COMPLETE');
    expect(state.items.find((item) => item.moduleId === 'fuel_tank_1')?.collected).toBe(true);
    expect(state.items.find((item) => item.moduleId === 'laser_cap')?.collected).toBe(false);
  });

  it('digs up a buried item when its tool is unlocked', () => {
    const { state } = playMission(levelById(1), {
      orbitSeed: 1,
      items: 'all',
      unlockedTools: ['laser'],
    });
    expect(state.phase).toBe('COMPLETE');
    expect(state.items.every((item) => item.collected)).toBe(true);
  });
});

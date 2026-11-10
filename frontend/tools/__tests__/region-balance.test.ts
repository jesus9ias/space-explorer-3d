// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { levelById } from '../../src/content/levels';
import { COMBAT, CONSTANTS } from '../../src/core/constants';
import { regionBalanceIssues, type RegionMeasurement } from '../balance';

const UMBRA = levelById(13);
const XAUGOR = levelById(24);
const digSeconds = (CONSTANTS.BURIED_DEPTH - CONSTANTS.EXPOSE_MARGIN) / CONSTANTS.DIG_RATE;

const good: RegionMeasurement = {
  levelId: 13,
  runs: 20,
  completed: 20,
  hpLeftMin: 2,
  fuelLeftMin: 12,
  fuelLeftMax: 30,
  fireSecondsMax: 1,
  relicTaken: true,
};

const warlordGood: RegionMeasurement = {
  ...good,
  levelId: 24,
  relicTaken: null,
  warlord: { withAll: 'key', laserSpent: XAUGOR.laser + 1, withThreeCells: 'key' },
};

const issues = (m: Partial<RegionMeasurement>, level = UMBRA) =>
  regionBalanceIssues({ ...good, ...m }, level, CONSTANTS, COMBAT);

describe('regionBalanceIssues: the rules of spec 18.10', () => {
  it('finds nothing wrong with a good measurement', () => {
    expect(issues({})).toEqual([]);
    expect(regionBalanceIssues(warlordGood, XAUGOR, CONSTANTS, COMBAT)).toEqual([]);
  });

  it('wants every seed completed with at least 1 HP', () => {
    expect(issues({ completed: 19 })).toHaveLength(1);
    expect(issues({ hpLeftMin: 0 })).toHaveLength(1);
  });

  it('wants between 5% and 50% of fuel left', () => {
    expect(issues({ fuelLeftMin: 4.9 })).toHaveLength(1);
    expect(issues({ fuelLeftMax: 50.1 })).toHaveLength(1);
    expect(issues({ fuelLeftMin: 5, fuelLeftMax: 50 })).toEqual([]);
  });

  it('wants laser for twice the digging, plus the firing at aliens', () => {
    const buried = UMBRA.minerals.filter((site) => site.type === 'buried').length;
    const room = UMBRA.laser - 2 * digSeconds * buried;
    expect(issues({ fireSecondsMax: room })).toEqual([]);
    expect(issues({ fireSecondsMax: room + 0.1 })).toHaveLength(1);
  });

  it("wants the relic's alien reached and destroyed with no modules", () => {
    expect(issues({ relicTaken: false })).toHaveLength(1);
  });

  it('wants the Warlord defeated and the key taken home with every relic', () => {
    const run = (warlord: RegionMeasurement['warlord']) =>
      regionBalanceIssues({ ...warlordGood, warlord }, XAUGOR, CONSTANTS, COMBAT);
    expect(run({ ...warlordGood.warlord!, withAll: 'no-key' })).toHaveLength(1);
    expect(run({ ...warlordGood.warlord!, withAll: 'failed' })).toHaveLength(1);
    expect(run(undefined)).toHaveLength(1);
  });

  it("wants level 24's own laser short of the fight, and 3 power cells enough", () => {
    const run = (warlord: RegionMeasurement['warlord']) =>
      regionBalanceIssues({ ...warlordGood, warlord }, XAUGOR, CONSTANTS, COMBAT);
    expect(run({ ...warlordGood.warlord!, laserSpent: XAUGOR.laser })).toHaveLength(1);
    expect(run({ ...warlordGood.warlord!, withThreeCells: 'failed' })).toHaveLength(1);
  });
});

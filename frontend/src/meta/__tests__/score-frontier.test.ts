// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { alienAt, newCombatMission, withAliens } from '../../../features/support/combat-builder';
import { newMission } from '../../../features/support/mission-builder';
import { SCORING } from '../../content/scoring';
import { runResultOf, scoreBreakdown, type RunResult } from '../score';

const plain: RunResult = {
  requiredMinerals: 4,
  itemsInCargo: 0,
  fuelLeftPercent: 20,
  hpLeft: 3,
  hpLost: 0,
  parTime: 200,
  time: 180,
};

describe('T-SCORE: the rows of Region II (spec 18.11)', () => {
  it('keeps the weights of the spec', () => {
    expect(SCORING.PER_ALIEN).toBe(50);
    expect(SCORING.WORMHOLE_KEY).toBe(1500);
  });

  it('adds 50 per alien destroyed', () => {
    const score = scoreBreakdown({ ...plain, aliensDestroyed: 7 });
    expect(score.aliens).toBe(350);
    expect(score.total).toBe(scoreBreakdown(plain).total + 350);
  });

  it('adds 1500 for the wormhole key in cargo, and nothing without it', () => {
    expect(scoreBreakdown({ ...plain, wormholeKey: true }).key).toBe(1500);
    expect(scoreBreakdown({ ...plain, wormholeKey: false }).key).toBe(0);
    expect(scoreBreakdown({ ...plain, wormholeKey: true }).total).toBe(
      scoreBreakdown(plain).total + 1500,
    );
  });

  it('has no aliens or key row in a run without them', () => {
    const score = scoreBreakdown(plain);
    expect(score).not.toHaveProperty('aliens');
    expect(score).not.toHaveProperty('key');
  });

  it('has rows that still add up to the total', () => {
    const run = { ...plain, fuelLeftPercent: 20.37, time: 170.11, aliensDestroyed: 3 };
    const { total, ...rows } = scoreBreakdown({ ...run, wormholeKey: true });
    expect(Object.values(rows).reduce((sum, value) => sum + value, 0)).toBe(total);
  });
});

describe('T-SCORE: the result of a mission with aliens', () => {
  it('counts the aliens destroyed', () => {
    const base = newCombatMission();
    const dead = { ...alienAt(base, 'sentinel', 50, 0), alive: false, hp: 0 };
    const living = alienAt(base, 'sentinel', -50, 0);
    expect(runResultOf(withAliens(base, [dead, living])).aliensDestroyed).toBe(1);
    expect(runResultOf(withAliens(base, [living])).aliensDestroyed).toBe(0);
  });

  it('leaves the count out on a level with no aliens', () => {
    expect(runResultOf(newMission())).not.toHaveProperty('aliensDestroyed');
  });
});

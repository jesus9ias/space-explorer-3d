// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { applyLoadout } from '../loadout';

const noTools = createFixtureLevel({ tools: [], fuel: 60, battery: 0, laser: 0 });

describe('applyLoadout: tools and base values', () => {
  it('uses the level values with no modules', () => {
    const level = createFixtureLevel({ fuel: 90, battery: 80, laser: 5 });
    expect(applyLoadout(level, [], [], TEST_CONSTANTS)).toMatchObject({
      level,
      fuel: 90,
      battery: 80,
      laser: 5,
      hp: 3,
      shieldCharges: 0,
      windFactor: 1,
      safeImpact: 10,
      crashImpact: 30,
      radarRadius: 50,
      radarShowsDirection: false,
      allMineralsDetected: false,
    });
  });

  it('provides the tools of the level', () => {
    const level = createFixtureLevel({ tools: ['laser'] });
    expect(applyLoadout(level, [], [], TEST_CONSTANTS).tools).toEqual(['laser']);
  });

  it('adds unlocked tools without repeating any', () => {
    const level = createFixtureLevel({ tools: ['laser'] });
    expect(applyLoadout(level, [], ['laser', 'turbines'], TEST_CONSTANTS).tools).toEqual([
      'laser',
      'turbines',
    ]);
  });

  it('gives a tool-less level no battery or laser', () => {
    expect(applyLoadout(noTools, [], [], TEST_CONSTANTS)).toMatchObject({ battery: 0, laser: 0 });
  });

  it('gives unlocked tools the UNLOCKED_ charge on a level that does not list them', () => {
    expect(applyLoadout(noTools, [], ['turbines', 'laser'], TEST_CONSTANTS)).toMatchObject({
      battery: 60,
      laser: 6,
    });
  });

  it('does not change the level', () => {
    const before = JSON.stringify(noTools);
    applyLoadout(noTools, [], ['turbines', 'laser'], TEST_CONSTANTS);
    expect(JSON.stringify(noTools)).toBe(before);
  });
});

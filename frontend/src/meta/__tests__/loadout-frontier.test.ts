// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_COMBAT } from '../../../features/support/combat-builder';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import type { ModuleId } from '../../content/types';
import { applyLoadout } from '../loadout';

const level = createFixtureLevel({ region: 2, fuel: 60, battery: 100, laser: 6 });
const params = (...modules: ModuleId[]) =>
  applyLoadout(level, modules, [], TEST_CONSTANTS, TEST_COMBAT);

describe('T-LOAD: the modules of Region II (spec 18.7)', () => {
  it.each<[ModuleId, object]>([
    ['fuel_tank_3', { fuel: 100 }],
    ['deflector', { deflectorCharges: 1 }],
    ['storm_sensor', { warningFactor: 2 }],
    ['battery_3', { battery: 190 }],
    ['targeting', { laserRange: 70, laserDps: TEST_COMBAT.LASER_DPS * 1.5 }],
    ['insulated_engines', { faultFactor: 0.5 }],
    ['hull_plating_2', { hp: 4 }],
    ['laser_cap_2', { laser: 14 }],
  ])('%s gives %o', (module, expected) => {
    expect(params(module)).toMatchObject(expected);
  });

  it('stacks with the modules of Region I', () => {
    expect(params('fuel_tank_2', 'fuel_tank_3').fuel).toBe(125);
    expect(params('hull_plating', 'hull_plating_2').hp).toBe(5);
    expect(params('laser_cap', 'laser_cap_2').laser).toBe(17);
    expect(params('battery_2', 'battery_3').battery).toBe(250);
  });

  it('sets none of the new values without a module that changes them', () => {
    const plain = params('fuel_tank_1', 'gyro');
    for (const key of [
      'deflectorCharges',
      'laserRange',
      'laserDps',
      'faultFactor',
      'warningFactor',
    ]) {
      expect(plain).not.toHaveProperty(key);
    }
  });

  it.each<[ModuleId, string, number]>([
    ['battery_3', 'battery', 0],
    ['laser_cap_2', 'laser', 0],
  ])('ignores %s without its tool', (module, key, value) => {
    const none = createFixtureLevel({ tools: [], battery: 0, laser: 0 });
    expect(applyLoadout(none, [module], [], TEST_CONSTANTS, TEST_COMBAT)).toMatchObject({
      [key]: value,
    });
  });

  it('ignores the targeting computer without the laser', () => {
    const none = createFixtureLevel({ tools: [], battery: 0, laser: 0 });
    const result = applyLoadout(none, ['targeting'], [], TEST_CONSTANTS, TEST_COMBAT);
    expect(result).not.toHaveProperty('laserRange');
    expect(result).not.toHaveProperty('laserDps');
  });

  it('uses five slots in Region II', () => {
    const five = params('fuel_tank_3', 'deflector', 'hull_plating_2', 'gyro', 'storm_sensor');
    expect(five).toMatchObject({ fuel: 100, deflectorCharges: 1, hp: 4, windFactor: 0.5 });
    expect(five.warningFactor).toBe(2);
  });

  it('works with the real values when none are given', () => {
    const result = applyLoadout(level, ['targeting'], [], TEST_CONSTANTS);
    expect(result.laserRange).toBe(70);
    expect(result.laserDps).toBeGreaterThan(0);
  });
});

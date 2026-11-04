// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { LOADOUT_SLOTS } from '../../content/modules';
import type { ModuleId } from '../../content/types';
import { applyLoadout, toggleLoadout } from '../loadout';

const level = createFixtureLevel({ fuel: 60, battery: 100, laser: 6 });
const params = (...modules: ModuleId[]) => applyLoadout(level, modules, [], TEST_CONSTANTS);

describe('T-LOAD: each module', () => {
  it.each<[ModuleId, object]>([
    ['fuel_tank_1', { fuel: 75 }],
    ['fuel_tank_2', { fuel: 85 }],
    ['battery_1', { battery: 140 }],
    ['battery_2', { battery: 160 }],
    ['laser_cap', { laser: 9 }],
    ['radar_array', { radarRadius: 90, radarShowsDirection: true }],
    ['prospector', { allMineralsDetected: true }],
    ['hull_plating', { hp: 4 }],
    ['shield_1', { shieldCharges: 1 }],
    ['shield_2', { shieldCharges: 2 }],
    ['gyro', { windFactor: 0.5 }],
    ['shocks', { safeImpact: 14, crashImpact: 36 }],
  ])('%s gives %o', (module, expected) => {
    expect(params(module)).toMatchObject(expected);
  });
});

describe('T-LOAD: rules', () => {
  it('stacks modules of the same family', () => {
    expect(params('fuel_tank_1', 'fuel_tank_2').fuel).toBe(100);
    expect(params('battery_1', 'battery_2').battery).toBe(200);
    expect(params('shield_1', 'shield_2').shieldCharges).toBe(3);
  });

  it('combines modules of different families', () => {
    expect(params('fuel_tank_1', 'hull_plating', 'gyro')).toMatchObject({
      fuel: 75,
      hp: 4,
      windFactor: 0.5,
    });
  });

  it('does not change the level', () => {
    params('fuel_tank_1', 'battery_1');
    expect(level.fuel).toBe(60);
    expect(level.battery).toBe(100);
  });

  it('ignores a battery module with no turbines', () => {
    const none = createFixtureLevel({ tools: [], battery: 0, laser: 0 });
    expect(applyLoadout(none, ['battery_1'], [], TEST_CONSTANTS).battery).toBe(0);
  });

  it('ignores a laser module with no laser', () => {
    const none = createFixtureLevel({ tools: [], battery: 0, laser: 0 });
    expect(applyLoadout(none, ['laser_cap'], [], TEST_CONSTANTS).laser).toBe(0);
  });

  it('adds to the charge of an unlocked tool', () => {
    const none = createFixtureLevel({ tools: [], battery: 0, laser: 0 });
    const result = applyLoadout(none, ['battery_1'], ['turbines'], TEST_CONSTANTS);
    expect(result.battery).toBe(TEST_CONSTANTS.UNLOCKED_BATTERY + 40);
  });

  it('uses no more than the slots, even if asked to', () => {
    const result = params('fuel_tank_1', 'fuel_tank_2', 'hull_plating', 'gyro');
    expect(LOADOUT_SLOTS).toBe(3);
    expect(result.windFactor).toBe(1);
  });
});

describe('T-LOAD: toggleLoadout', () => {
  it('equips a module', () => {
    expect(toggleLoadout([], 'gyro')).toEqual(['gyro']);
  });

  it('takes off an equipped module', () => {
    expect(toggleLoadout(['gyro', 'shocks'], 'gyro')).toEqual(['shocks']);
  });

  it('adds nothing past the 3 slots', () => {
    const full: ModuleId[] = ['gyro', 'shocks', 'hull_plating'];
    expect(toggleLoadout(full, 'shield_1')).toEqual(full);
  });

  it('does not change its input', () => {
    const loadout: ModuleId[] = ['gyro'];
    toggleLoadout(loadout, 'shocks');
    expect(loadout).toEqual(['gyro']);
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import type { ModuleId } from '../../content/types';
import { applyLoadout, slotsFor, toggleLoadout } from '../loadout';

const SIX: ModuleId[] = [
  'fuel_tank_1',
  'fuel_tank_2',
  'hull_plating',
  'shield_1',
  'shield_2',
  'shocks',
];

describe('T-LOAD: slots by region (spec 18.1)', () => {
  it('has 3 slots in Region I, also for a level with no region', () => {
    expect(slotsFor(createFixtureLevel())).toBe(3);
    expect(slotsFor(createFixtureLevel({ region: 1 }))).toBe(3);
  });

  it('has 5 slots in Region II', () => {
    expect(slotsFor(createFixtureLevel({ region: 2 }))).toBe(5);
  });

  it('applies only the first 3 modules in Region I', () => {
    const level = createFixtureLevel({ fuel: 60, region: 1 });
    const params = applyLoadout(level, SIX, [], TEST_CONSTANTS);
    expect(params).toMatchObject({ fuel: 100, hp: 4, shieldCharges: 0 });
  });

  it('applies the first 5 modules in Region II', () => {
    const level = createFixtureLevel({ fuel: 60, region: 2 });
    const params = applyLoadout(level, SIX, [], TEST_CONSTANTS);
    expect(params).toMatchObject({ fuel: 100, hp: 4, shieldCharges: 3, safeImpact: 10 });
  });

  it('toggles up to the slots it is given', () => {
    expect(toggleLoadout(SIX.slice(0, 4), 'shield_2', 5)).toEqual(SIX.slice(0, 5));
    expect(toggleLoadout(SIX.slice(0, 5), 'shocks', 5)).toEqual(SIX.slice(0, 5));
    expect(toggleLoadout(SIX.slice(0, 3), 'shield_1')).toEqual(SIX.slice(0, 3));
  });
});

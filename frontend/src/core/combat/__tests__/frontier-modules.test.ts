// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  alienAt,
  pointInSight,
  TEST_COMBAT,
  withAliens,
} from '../../../../features/support/combat-builder';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import {
  DT,
  eventsOfType,
  input,
  NO_INPUT,
  parkedAt,
  run,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS } from '../../../../features/support/test-constants';
import { warningAt, withWeather } from '../../../../features/support/weather-builder';
import type { LevelConfig, ModuleId } from '../../../content/types';
import { applyLoadout } from '../../../meta/loadout';
import { createMission } from '../../mission/mission';
import type { MissionState } from '../../mission/types';

const K = TEST_COMBAT.ALIEN_KINDS;
const FIRE = input({ fire: true });

/** A mission on the fixture level of Region II with a loadout and the frozen values. */
function equipped(modules: ModuleId[], level: Partial<LevelConfig> = {}): MissionState {
  const fixture = createFixtureLevel({ region: 2, ...level });
  return createMission(applyLoadout(fixture, modules, [], TEST_CONSTANTS, TEST_COMBAT), {
    orbitSeed: 1,
    collectedItems: [],
    constants: TEST_CONSTANTS,
    combat: TEST_COMBAT,
  });
}

function facingSentinel(modules: ModuleId[], distance = 40) {
  const base = parkedAt(equipped(modules));
  const spot = pointInSight(base, distance, true);
  return withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z)]);
}

describe('T-CMB: the deflector (spec 18.7)', () => {
  it('starts the mission with its charge', () => {
    expect(equipped(['deflector']).deflectorCharges).toBe(1);
    expect(equipped([]).deflectorCharges).toBe(0);
  });

  it('absorbs the first alien shot instead of 1 HP', () => {
    const state = facingSentinel(['deflector']);
    const { state: next, events } = run(state, NO_INPUT, K.sentinel.charge + 2 * DT);
    expect(next.hp).toBe(3);
    expect(next.deflectorCharges).toBe(0);
    expect(next.invulnerable).toBeGreaterThan(1.4);
    expect(eventsOfType(events, 'DeflectorAbsorbed')).toEqual([
      { type: 'DeflectorAbsorbed', charges: 0 },
    ]);
    expect(eventsOfType(events, 'Damaged')).toHaveLength(0);
  });

  it('lets the next shot through', () => {
    const spent = withState(facingSentinel(['deflector']), { deflectorCharges: 0 });
    const { state: next } = run(spent, NO_INPUT, K.sentinel.charge + 2 * DT);
    expect(next.hp).toBe(2);
  });

  it('does not take a shot that misses', () => {
    const state = facingSentinel(['deflector']);
    const charging = run(state, NO_INPUT, DT).state;
    const moved = withState(charging, {
      lander: { x: charging.lander.x + TEST_COMBAT.ALIEN_SHOT_RADIUS + 0.5 },
    });
    expect(run(moved, NO_INPUT, K.sentinel.charge).state.deflectorCharges).toBe(1);
  });

  it('does not touch the shields of orbit', () => {
    const state = equipped(['deflector', 'shield_1']);
    expect(state.shieldCharges).toBe(1);
    expect(state.deflectorCharges).toBe(1);
  });
});

describe('T-CMB: the targeting computer (spec 18.7)', () => {
  it('locks an alien beyond the plain range and within its own', () => {
    const plain = facingSentinel([], TEST_COMBAT.LASER_RANGE + 10);
    expect(run(plain, NO_INPUT, DT).state.target).toBe(null);
    const aided = facingSentinel(['targeting'], TEST_COMBAT.LASER_RANGE + 10);
    expect(run(aided, NO_INPUT, DT).state.target).toBe(aided.aliens[0]!.id);
  });

  it('deals one and a half times the damage', () => {
    const alien = (modules: ModuleId[]) => {
      const state = facingSentinel(modules, 20);
      const tough = withAliens(state, [{ ...state.aliens[0]!, hp: 100, cooldown: 99 }]);
      return run(tough, FIRE, 0.5).state.aliens[0]!;
    };
    const plainDamage = 100 - alien([]).hp;
    const aidedDamage = 100 - alien(['targeting']).hp;
    expect(aidedDamage).toBeCloseTo(plainDamage * 1.5, 6);
  });
});

describe('T-WEA: the storm sensor and insulated engines (spec 18.7)', () => {
  const LIGHTNING = { lightning: { interval: [10, 16] as [number, number] } };

  it('makes every warning last twice as long', () => {
    const state = parkedAt(
      equipped(['storm_sensor'], { weather: { ...LIGHTNING, meteors: { interval: [10, 16] } } }),
    );
    const due = withWeather(state, {
      lightning: { nextIn: DT / 2, warning: null },
      meteors: { nextIn: DT / 2, warning: null },
    });
    const next = run(due, NO_INPUT, DT).state;
    expect(next.weather.lightning?.warning?.timeLeft).toBeCloseTo(
      TEST_COMBAT.LIGHTNING_WARNING * 2,
      6,
    );
    expect(next.weather.meteors?.warning?.timeLeft).toBeCloseTo(
      TEST_COMBAT.LIGHTNING_WARNING * 2,
      6,
    );
  });

  it('halves the engine fault', () => {
    const state = parkedAt(equipped(['insulated_engines'], { weather: LIGHTNING }));
    const { lander } = state;
    const struck = withWeather(state, {
      lightning: { nextIn: 999, warning: warningAt(lander.x, lander.z, DT) },
    });
    const next = run(struck, NO_INPUT, DT).state;
    expect(next.weather.faultTime).toBeCloseTo(TEST_COMBAT.ENGINE_FAULT_TIME * 0.5, 6);
  });
});

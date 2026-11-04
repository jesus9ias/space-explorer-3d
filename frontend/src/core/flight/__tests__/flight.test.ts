// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import {
  DT,
  eventsOfType,
  ground,
  inAir,
  inLake,
  input,
  justAboveGround,
  newMission,
  NO_INPUT,
  parkedAt,
  run,
  seaOf,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { classifyLanding, impactOf, isInWater, windAt } from '../flight';

describe('T-FLT: impact', () => {
  it('combines the vertical speed with half of the horizontal speed', () => {
    expect(impactOf(-8, 20, 0, C)).toBeCloseTo(Math.hypot(8, 10), 10);
    expect(impactOf(-8, 12, 16, C)).toBeCloseTo(Math.hypot(8, 10), 10);
  });
});

describe('T-FLT: landing classification', () => {
  it.each([
    [0, 'safe'],
    [10, 'safe'],
    [10.01, 'hard'],
    [30, 'hard'],
    [30.01, 'crash'],
  ])('impact %f is %s', (impact, expected) => {
    expect(classifyLanding(impact, 10, 30)).toBe(expected);
  });
});

describe('T-FLT: in water', () => {
  const level = createFixtureLevel({ seaLevel: 0.1, amp: 50 }); // sea at y = 5

  it('is true only below the water line', () => {
    expect(isInWater(level, 4.1, C)).toBe(true);
    expect(isInWater(level, 4.2, C)).toBe(false);
    expect(isInWater(level, 4.3, C)).toBe(false);
  });

  it('is never true on a level with no liquid', () => {
    expect(isInWater(createFixtureLevel({ liquid: 'none' }), -50, C)).toBe(false);
  });
});

describe('T-FLT: wind', () => {
  const level = createFixtureLevel({ wind: 10 });

  it('is deterministic', () => {
    expect(windAt(level, 12, 1)).toEqual(windAt(createFixtureLevel({ wind: 10 }), 12, 1));
  });

  it('stays within the strength range', () => {
    for (let t = 0; t < 200; t += 3) {
      const { x, z } = windAt(level, t, 1);
      expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(10 * 0.2 - 1e-9);
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(10 + 1e-9);
    }
  });

  it('scales with the wind factor', () => {
    expect(windAt(level, 5, 0.5).x).toBeCloseTo(windAt(level, 5, 1).x / 2, 10);
  });

  it('is zero on a level with no wind', () => {
    const { x, z } = windAt(createFixtureLevel({ wind: 0 }), 5, 1);
    expect(Math.hypot(x, z)).toBe(0);
  });
});

describe('T-FLT: integration and burn', () => {
  const calm = { level: { wind: 0 } };

  it('uses semi-implicit Euler: position moves with the new velocity', () => {
    const start = inAir(newMission(calm));
    const { lander } = stepOnce(start).state;
    const expectedVy = -C.BASE_GRAVITY * DT;
    expect(lander.vy).toBeCloseTo(expectedVy, 10);
    expect(lander.y).toBeCloseTo(start.lander.y + expectedVy * DT, 10);
  });

  it('applies gravity times the level multiplier', () => {
    const start = inAir(newMission({ level: { wind: 0, gravity: 1.5 } }));
    expect(stepOnce(start).state.lander.vy).toBeCloseTo(-C.BASE_GRAVITY * 1.5 * DT, 10);
  });

  it('applies vertical drag', () => {
    const start = withState(inAir(newMission(calm)), { lander: { vy: -50 } });
    const expected = -50 + (-C.BASE_GRAVITY + C.V_DRAG * 50) * DT;
    expect(stepOnce(start).state.lander.vy).toBeCloseTo(expected, 10);
  });

  it('adds up the main and side burn', () => {
    const start = inAir(newMission(calm));
    const { state } = run(start, input({ thrust: true, moveX: 1 }), 1);
    expect(start.fuel - state.fuel).toBeCloseTo(C.FUEL_BURN + C.SIDE_BURN, 6);
  });

  it('uses one side burn on a diagonal, which is not normalized', () => {
    const start = inAir(newMission(calm));
    const diagonal = stepOnce(start, input({ moveX: 1, moveY: 1 })).state;
    expect(start.fuel - diagonal.fuel).toBeCloseTo(C.SIDE_BURN * DT, 10);
    expect(diagonal.lander.vx).toBeCloseTo(C.H_ACCEL * DT, 10);
    expect(diagonal.lander.vz).toBeCloseTo(-C.H_ACCEL * DT, 10);
  });

  it('maps moveY +1 to -Z, away from the camera', () => {
    const { lander } = run(inAir(newMission(calm)), input({ moveY: 1 }), 1).state;
    expect(lander.z).toBeLessThan(0);
  });

  it('gives no side force with no fuel', () => {
    const start = withState(inAir(newMission(calm)), { fuel: 0 });
    expect(stepOnce(start, input({ moveX: 1 })).state.lander.vx).toBe(0);
  });

  it('never lets fuel go below zero', () => {
    const start = withState(inAir(newMission(calm)), { fuel: 0.001 });
    expect(stepOnce(start, input({ thrust: true })).state.fuel).toBe(0);
  });

  it('reports the active propulsion', () => {
    const start = inAir(newMission(calm));
    expect(stepOnce(start, input({ thrust: true })).state.propulsion).toBe('thrusters');
    expect(stepOnce(start).state.propulsion).toBe(null);
  });
});

describe('T-FLT: entry', () => {
  const entering = (state = newMission()) =>
    withState(inAir(state, 600, 'ENTRY'), { lander: { vy: -C.ENTRY_SPEED } });

  it('ignores input and burns no fuel', () => {
    const { state } = run(entering(), input({ thrust: true, moveX: 1 }), 1);
    expect(state.fuel).toBe(state.params.fuel);
    expect(state.lander.vy).toBeLessThan(-C.ENTRY_SPEED);
  });

  it('already applies gravity and wind', () => {
    const { state } = run(entering(newMission({ level: { wind: 10 } })), NO_INPUT, 1);
    expect(Math.hypot(state.lander.vx, state.lander.vz)).toBeGreaterThan(0);
  });

  it('moves to DESCENT at the entry time, not before', () => {
    expect(run(entering(), NO_INPUT, C.ENTRY_TIME - 1 / 60).state.phase).toBe('ENTRY');
    expect(run(entering(), NO_INPUT, C.ENTRY_TIME).state.phase).toBe('DESCENT');
  });
});

describe('T-FLT: landing', () => {
  const landing = (vy: number, vx = 0) =>
    stepOnce(justAboveGround(newMission({ level: { wind: 0 } }), vy, vx));

  it('emits a soft Landed event with the impact', () => {
    const [event] = eventsOfType(landing(-8).events, 'Landed');
    expect(event?.hard).toBe(false);
    expect(event?.impact).toBeCloseTo(8.1, 0);
  });

  it('emits a hard Landed event and a Damaged event', () => {
    const { events } = landing(-18);
    expect(eventsOfType(events, 'Landed')[0]?.hard).toBe(true);
    expect(eventsOfType(events, 'Damaged')[0]?.source).toBe('landing');
  });

  it('stops the lander on the ground', () => {
    const { state } = landing(-8, 3);
    expect(state.lander).toMatchObject({ vx: 0, vy: 0, vz: 0, parked: true });
    expect(state.lander.y).toBe(ground(state, state.lander.x, state.lander.z));
  });

  it('uses the safe impact of the mission', () => {
    const state = newMission({ level: { wind: 0 }, params: { safeImpact: 14, crashImpact: 36 } });
    expect(stepOnce(justAboveGround(state, -12)).state.hp).toBe(3);
  });

  it('uses the crash impact of the mission', () => {
    const state = newMission({ level: { wind: 0 }, params: { safeImpact: 14, crashImpact: 36 } });
    expect(stepOnce(justAboveGround(state, -33)).state.phase).toBe('SURFACE');
  });

  it('a hard landing with 1 HP explodes instead of parking', () => {
    const state = withState(justAboveGround(newMission({ level: { wind: 0 } }), -18), { hp: 1 });
    expect(stepOnce(state).state.phase).toBe('EXPLODING');
  });

  it('a later landing does not change the phase', () => {
    const start = withState(inAir(newMission({ level: { wind: 0 } }), 0.01, 'ESCAPE'), {
      lander: { vy: -5 },
    });
    expect(stepOnce(start).state.phase).toBe('ESCAPE');
  });
});

describe('T-FLT: hop', () => {
  const parked = () => parkedAt(newMission({ level: { wind: 0 } }));
  const press = input({ thrust: true, thrustPressed: true });

  it('needs a fresh press', () => {
    const { state, events } = stepOnce(parked(), input({ thrust: true }));
    expect(state.lander.parked).toBe(true);
    expect(eventsOfType(events, 'LiftedOff')).toEqual([]);
  });

  it('lifts off at the hop speed and spends the hop fuel', () => {
    const { state, events } = stepOnce(parked(), press);
    expect(state.lander.parked).toBe(false);
    expect(state.lander.vy).toBe(C.HOP_SPEED);
    expect(state.fuel).toBe(state.params.fuel - C.HOP_FUEL);
    expect(eventsOfType(events, 'LiftedOff')).toHaveLength(1);
  });

  it('still happens with less than the hop fuel, and leaves fuel at 0', () => {
    const { state } = stepOnce(withState(parked(), { fuel: 0.5 }), press);
    expect(state.lander.parked).toBe(false);
    expect(state.fuel).toBe(0);
  });

  it('does not happen with no fuel', () => {
    expect(stepOnce(withState(parked(), { fuel: 0 }), press).state.lander.parked).toBe(true);
  });

  it('emits the cannot drive hint once per press of a movement key', () => {
    const { events } = run(parked(), input({ moveX: 1 }), 1);
    expect(eventsOfType(events, 'CannotDrive')).toHaveLength(1);
  });
});

describe('T-FLT: water', () => {
  const lake = (options = {}) => inLake(newMission({ level: { wind: 0 }, ...options }));

  it('uses the water gravity, drag and turbine forces', () => {
    const start = withState(lake(), { lander: { vy: -2 } });
    const expected = -2 + (-C.BASE_GRAVITY * C.WATER_GRAVITY + C.WATER_DRAG * 2) * DT;
    expect(stepOnce(start).state.lander.vy).toBeCloseTo(expected, 10);
  });

  it('turbines push up and sideways', () => {
    const { lander } = stepOnce(lake(), input({ thrust: true, moveX: 1 })).state;
    expect(lander.vy).toBeCloseTo((-C.BASE_GRAVITY * C.WATER_GRAVITY + C.TURBINE_UP) * DT, 10);
    expect(lander.vx).toBeCloseTo(C.TURBINE_ACCEL * DT, 10);
  });

  it('moving sideways also drains the battery', () => {
    const start = lake();
    const { state } = run(start, input({ moveX: 1 }), 1);
    expect(start.battery - state.battery).toBeCloseTo(C.TURBINE_BURN, 6);
  });

  it('gives no force with an empty battery', () => {
    const start = withState(lake(), { battery: 0 });
    const { lander, propulsion } = stepOnce(start, input({ thrust: true, moveX: 1 })).state;
    expect(lander.vx).toBe(0);
    expect(lander.vy).toBeLessThan(0);
    expect(propulsion).toBe(null);
  });

  it('never parks in water', () => {
    const start = inLake(newMission({ level: { wind: 0 } }), 0);
    expect(run(start, NO_INPUT, 1).state.lander.parked).toBe(false);
  });

  it('a soft touch of the lake bed costs nothing', () => {
    const start = withState(inLake(newMission({ level: { wind: 0 } }), 0.01), {
      lander: { vy: -5 },
    });
    const { state, events } = stepOnce(start);
    expect(state.hp).toBe(3);
    expect(eventsOfType(events, 'Damaged')).toEqual([]);
  });

  it('a very fast hit on the lake bed costs only 1 HP', () => {
    const start = withState(inLake(newMission({ level: { wind: 0 } }), 0.01), {
      lander: { vy: -60 },
    });
    const { state } = stepOnce(start);
    expect(state.hp).toBe(2);
    expect(state.phase).toBe('SURFACE');
  });

  it('losing the last HP on the lake bed destroys the lander', () => {
    const start = withState(inLake(newMission({ level: { wind: 0 } }), 0.01), {
      hp: 1,
      lander: { vy: -60 },
    });
    expect(stepOnce(start).state.phase).toBe('EXPLODING');
  });

  it('counts a first touch of the lake bed as the first contact', () => {
    const start = withState(inLake(newMission({ level: { wind: 0 } }), 0.01), {
      phase: 'DESCENT',
      lander: { vy: -5 },
    });
    expect(stepOnce(start).state.phase).toBe('SURFACE');
  });

  it('emits Submerged and Surfaced', () => {
    const state = newMission({ level: { wind: 0 } });
    const line = seaOf(state) - C.WATER_LINE_OFFSET;
    const above = withState(inLake(state), { lander: { y: line + 0.01, vy: -3 } });
    expect(eventsOfType(stepOnce(above).events, 'Submerged')).toHaveLength(1);
    const below = withState(inLake(state), { lander: { y: line - 0.01, vy: 3 } });
    expect(eventsOfType(stepOnce(below).events, 'Surfaced')).toHaveLength(1);
  });

  it('never charges the battery above its maximum', () => {
    const start = withState(parkedAt(newMission({ level: { wind: 0 } })), { battery: 99.9 });
    expect(run(start, NO_INPUT, 2).state.battery).toBe(start.params.battery);
  });

  it('leaves a level with no battery at zero', () => {
    const start = parkedAt(newMission({ level: { wind: 0, battery: 0, tools: [] } }));
    expect(run(start, NO_INPUT, 2).state.battery).toBe(0);
  });
});

describe('T-FLT: wind on the lander', () => {
  it('the mission wind factor reduces the push', () => {
    const start = (windFactor: number) =>
      inAir(newMission({ level: { wind: 10 }, params: { windFactor } }));
    const full = run(start(1), NO_INPUT, 2).state.lander;
    const half = run(start(0.5), NO_INPUT, 2).state.lander;
    expect(Math.hypot(half.x, half.z)).toBeLessThan(Math.hypot(full.x, full.z));
  });
});

describe('T-MIS: stranded timers', () => {
  const parked = () => parkedAt(newMission({ level: { wind: 0 } }));

  it('do not run with fuel left', () => {
    expect(run(parked(), NO_INPUT, 4).state.phase).toBe('SURFACE');
  });

  it('fail exactly at the timeout, not before', () => {
    const empty = withState(parked(), { fuel: 0 });
    expect(run(empty, NO_INPUT, C.STRANDED_TIMEOUT - 1 / 60).state.phase).toBe('SURFACE');
    expect(run(empty, NO_INPUT, C.STRANDED_TIMEOUT).state.phase).toBe('FAILED');
  });

  it('reset when the condition ends', () => {
    const recovering = withState(parked(), { fuel: 1, strandedTime: 2 });
    expect(stepOnce(recovering).state.strandedTime).toBe(0);
  });

  it('use the cause of each case', () => {
    const empty = withState(parked(), { fuel: 0 });
    expect(run(empty, NO_INPUT, C.STRANDED_TIMEOUT).state.failure).toBe('stranded');
    const bed = withState(inLake(newMission({ level: { wind: 0 } }), 0), { battery: 0 });
    expect(run(bed, NO_INPUT, C.STRANDED_TIMEOUT).state.failure).toBe('battery');
  });
});

describe('T-MIS: explosion', () => {
  it('becomes FAILED after the explosion time, with no input', () => {
    const start = withState(justAboveGround(newMission({ level: { wind: 0 } }), -46), {});
    const exploding = stepOnce(start).state;
    expect(exploding.phase).toBe('EXPLODING');
    expect(exploding.failure).toBe('crash');
    const moved = run(exploding, input({ thrust: true, moveX: 1 }), C.EXPLOSION_TIME - 1 / 60);
    expect(moved.state.phase).toBe('EXPLODING');
    expect(moved.state.fuel).toBe(exploding.fuel);
    const done = run(exploding, NO_INPUT, C.EXPLOSION_TIME);
    expect(done.state.phase).toBe('FAILED');
    expect(eventsOfType(done.events, 'MissionFailed')).toEqual([
      { type: 'MissionFailed', cause: 'crash' },
    ]);
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_COMBAT as K } from '../../../../features/support/combat-builder';
import {
  eventsOfType,
  input,
  NO_INPUT,
  run,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import {
  angleBetween,
  fighterHolding,
  pirateAhead,
  TEST_VARIETY as V,
  varietyOrbit,
  withFighter,
  withPirate,
} from '../../../../features/support/variety-builder';
import type { MissionState } from '../../mission/types';

const velocity = (state: MissionState) => {
  const p = state.orbit.pirates[0]!;
  return { x: p.vx, y: p.vy, z: p.vz };
};

const pirates = (aggression: number, pool = 1) =>
  varietyOrbit({ pirates: pool, aggression }, { god: true });

const fighters = (aggression: number, pool = 1) =>
  varietyOrbit({ fighters: pool, aggression }, { god: true });

const moving = (state: MissionState, vx: number) =>
  withState(state, { lander: { ...state.lander, vx } });

describe('T-ORB: hunting pirates (spec 19.2)', () => {
  it('keeps its course with no aggression', () => {
    const start = pirateAhead(pirates(0), 100);
    const end = run(start, input({ moveX: 1 }), 1).state;
    expect(angleBetween(velocity(start), velocity(end))).toBeCloseTo(0, 10);
  });

  it('turns toward the lander, by at most its turn rate, keeping its speed', () => {
    const start = pirateAhead(pirates(1), 100);
    const end = run(start, input({ moveX: 1 }), 1).state;
    const turned = angleBetween(velocity(start), velocity(end));
    expect(turned).toBeGreaterThan(0.05);
    expect(turned).toBeLessThanOrEqual(V.PIRATE_TURN_RATE + 1e-9);
    expect(end.orbit.pirates[0]!.vx).toBeGreaterThan(0);
    expect(
      Math.hypot(end.orbit.pirates[0]!.vx, end.orbit.pirates[0]!.vy, end.orbit.pirates[0]!.vz),
    ).toBeCloseTo(40, 6);
  });

  it('turns slower with less aggression', () => {
    const fierce = run(pirateAhead(pirates(1), 100), input({ moveX: 1 }), 0.5).state;
    const mild = run(pirateAhead(pirates(0.3), 100), input({ moveX: 1 }), 0.5).state;
    const start = velocity(pirateAhead(pirates(1), 100));
    expect(angleBetween(start, velocity(mild))).toBeLessThan(angleBetween(start, velocity(fierce)));
    expect(angleBetween(start, velocity(mild))).toBeLessThanOrEqual(
      0.3 * V.PIRATE_TURN_RATE * 0.5 + 1e-9,
    );
  });

  it('leads the lander: it aims ahead of a lander that keeps moving', () => {
    const start = moving(pirateAhead(pirates(1), 100), 20);
    const end = stepOnce(start, input({ moveX: 1 })).state;
    const p = end.orbit.pirates[0]!;
    // Turned toward the lead point, which is right of where the lander is now.
    expect(p.vx).toBeGreaterThan(0);
  });

  it('flies straight within the break distance', () => {
    const start = pirateAhead(pirates(1), V.PIRATE_BREAK_Z - 5);
    const end = run(start, input({ moveX: 1 }), 0.2).state;
    expect(angleBetween(velocity(start), velocity(end))).toBeCloseTo(0, 10);
  });

  it('sends a second pirate from the other side, after a pair delay', () => {
    const start = withPirate(pirates(V.PIRATE_PAIR_AGGRESSION, 3), { timer: 1 / 120 });
    const first = stepOnce(start).state.orbit.pirates;
    expect(first[0]!.active).toBe(true);
    expect(first[1]!.active).toBe(false);
    expect(first[1]!.timer).toBeCloseTo(V.PIRATE_PAIR_DELAY, 10);
    expect(first[1]!.pairSide).toBe(-Math.sign(first[0]!.x - start.lander.x));
    const later = run(stepOnce(start).state, NO_INPUT, V.PIRATE_PAIR_DELAY + 0.05).state;
    const [a, b] = later.orbit.pirates;
    expect(b!.active).toBe(true);
    expect(Math.sign(a!.x - later.lander.x)).toBe(-Math.sign(b!.x - later.lander.x));
  });

  it('sends no pair below the pair aggression', () => {
    const start = withPirate(pirates(V.PIRATE_PAIR_AGGRESSION - 0.1, 3), { timer: 1 / 120 });
    const next = stepOnce(start).state.orbit.pirates;
    expect(next[1]!.timer).toBe(start.orbit.pirates[1]!.timer - 1 / 60);
  });
});

describe('T-ORB: hunting fighters (spec 19.2)', () => {
  it('tracks its post faster with aggression', () => {
    const start = fighterHolding(fighters(1), { x: 30 });
    const next = stepOnce(start).state.orbit.fighters[0]!;
    const step = (K.FIGHTER_TRACK_SPEED * (1 + V.FIGHTER_TRACK_BOOST)) / 60;
    expect(next.x).toBeCloseTo(30 - step, 6);
  });

  it('leads its lock by the lander velocity', () => {
    const start = moving(fighterHolding(fighters(1), { cooldown: 0 }), 10);
    const { state } = stepOnce(start);
    const f = state.orbit.fighters[0]!;
    expect(f.charge).toBe(K.FIGHTER_CHARGE);
    const lander = state.lander;
    const centerY = lander.y + C.LANDER_CENTER_HEIGHT;
    const distance = Math.hypot(f.x - lander.x, f.y - centerY, f.z);
    const lead = lander.vx * (K.FIGHTER_CHARGE + distance / K.FIGHTER_BOLT_SPEED);
    expect(f.lock!.x).toBeCloseTo(lander.x + lead, 6);
    expect(f.lock!.y).toBeCloseTo(
      centerY + lander.vy * (K.FIGHTER_CHARGE + distance / K.FIGHTER_BOLT_SPEED),
      6,
    );
  });

  it('does not lead with no aggression', () => {
    const start = moving(fighterHolding(fighters(0), { cooldown: 0 }), 10);
    const { state } = stepOnce(start);
    expect(state.orbit.fighters[0]!.lock!.x).toBeCloseTo(state.lander.x, 10);
  });

  it('shortens its cooldown with aggression', () => {
    const start = fighterHolding(fighters(1), { charge: 1 / 120, lock: { x: 0, y: 0, z: 0 } });
    for (let seed = 1; seed < 40; seed++) {
      const next = stepOnce({ ...start, rng: { state: seed } }).state.orbit.fighters[0]!;
      expect(next.cooldown).toBeGreaterThanOrEqual(
        K.FIGHTER_COOLDOWN_MIN * (1 - V.FIGHTER_COOLDOWN_CUT) - 1e-9,
      );
      expect(next.cooldown).toBeLessThanOrEqual(
        K.FIGHTER_COOLDOWN_MAX * (1 - V.FIGHTER_COOLDOWN_CUT) + 1e-9,
      );
    }
  });

  it('fires a fan of bolts, spread on X, at the fan aggression', () => {
    const lock = { x: 0, y: 1, z: 0 };
    const start = fighterHolding(fighters(V.FIGHTER_FAN_AGGRESSION), { charge: 1 / 120, lock });
    const { state, events } = stepOnce(start);
    expect(state.orbit.bolts).toHaveLength(V.FIGHTER_FAN_BOLTS);
    expect(eventsOfType(events, 'FighterFired')).toHaveLength(1);
    // Each bolt flies at its own target: follow it to the lock's Z.
    const xs = state.orbit.bolts
      .map((b) => b.x + (b.vx * (lock.z - b.z)) / b.vz)
      .sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(lock.x - V.FIGHTER_FAN_SPREAD, 6);
    expect(xs[1]).toBeCloseTo(lock.x, 6);
    expect(xs[2]).toBeCloseTo(lock.x + V.FIGHTER_FAN_SPREAD, 6);
  });

  it('fires one bolt below the fan aggression', () => {
    const lock = { x: 0, y: 1, z: 0 };
    const start = fighterHolding(fighters(V.FIGHTER_FAN_AGGRESSION - 0.1), {
      charge: 1 / 120,
      lock,
    });
    expect(stepOnce(start).state.orbit.bolts).toHaveLength(1);
  });

  it('takes a new post after each shot with aggression, within the post limits', () => {
    const lock = { x: 0, y: 1, z: 0 };
    const start = fighterHolding(fighters(0.2), { charge: 1 / 120, lock });
    const next = stepOnce(start).state.orbit.fighters[0]!;
    expect([next.postX, next.postY]).not.toEqual([4, 3]);
    const distance = Math.hypot(next.postX, next.postY);
    expect(distance).toBeGreaterThanOrEqual(K.FIGHTER_POST_MIN);
    expect(distance).toBeLessThanOrEqual(K.FIGHTER_SPAWN_XY);
  });

  it('keeps its post with no aggression', () => {
    const lock = { x: 0, y: 1, z: 0 };
    const next = stepOnce(fighterHolding(fighters(0), { charge: 1 / 120, lock })).state.orbit
      .fighters[0]!;
    expect([next.postX, next.postY]).toEqual([4, 3]);
  });

  it('dives at the lander at the end of its life, at the dive aggression', () => {
    const start = fighterHolding(fighters(V.FIGHTER_DIVE_AGGRESSION), { life: K.FIGHTER_MAX_LIFE });
    const { state, events } = stepOnce(start);
    const f = state.orbit.fighters[0]!;
    expect(f.active).toBe(true);
    expect(f.dive).toBeDefined();
    expect(Math.hypot(f.dive!.vx, f.dive!.vy, f.dive!.vz)).toBeCloseTo(V.FIGHTER_DIVE_SPEED, 6);
    expect(f.dive!.vz).toBeGreaterThan(0);
    expect(eventsOfType(events, 'FighterDiving')).toEqual([{ type: 'FighterDiving', index: 0 }]);
  });

  it('flies straight on its dive, never charging, and leaves once behind', () => {
    const start = fighterHolding(fighters(1), { life: K.FIGHTER_MAX_LIFE, cooldown: 0 });
    const dove = stepOnce(start).state;
    const later = run(dove, input({ moveX: 1 }), 0.5).state.orbit.fighters[0]!;
    const first = dove.orbit.fighters[0]!;
    expect(later.dive).toEqual(first.dive);
    expect(later.charge).toBe(0);
    // 110 u to fly at 70 u/s, and the pool waits at least 1 s before it sends it again.
    const gone = run(dove, input({ moveX: 1 }), 2.2).state.orbit.fighters[0]!;
    expect(gone.active).toBe(false);
  });

  it('costs HP when a dive touches the lander', () => {
    const start = varietyOrbit({ fighters: 1, aggression: 1 });
    const centerY = start.lander.y + C.LANDER_CENTER_HEIGHT;
    const state = withFighter(start, {
      active: true,
      x: start.lander.x,
      y: centerY,
      z: -1,
      life: K.FIGHTER_MAX_LIFE + 1,
      dive: { vx: 0, vy: 0, vz: V.FIGHTER_DIVE_SPEED },
    });
    const { state: next, events } = stepOnce(state);
    expect(next.hp).toBe(start.hp - 1);
    expect(eventsOfType(events, 'Damaged')[0]).toMatchObject({ source: 'pirate' });
  });

  it('leaves at the end of its life below the dive aggression', () => {
    const start = fighterHolding(fighters(V.FIGHTER_DIVE_AGGRESSION - 0.1), {
      life: K.FIGHTER_MAX_LIFE,
    });
    expect(stepOnce(start).state.orbit.fighters[0]!.active).toBe(false);
  });
});

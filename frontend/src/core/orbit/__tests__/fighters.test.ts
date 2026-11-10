// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_COMBAT as K } from '../../../../features/support/combat-builder';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import {
  inOrbit,
  input,
  NO_INPUT,
  run,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { applyLoadout } from '../../../meta/loadout';
import { createMission } from '../../mission/mission';
import type { FighterState, MissionState } from '../../mission/types';
import { spawnFighter } from '../orbit';

function orbitWith(fighters: number | undefined, options: { god?: boolean; seed?: number } = {}) {
  const level = createFixtureLevel({
    region: 2,
    orbit: { duration: 45, asteroids: 0, pirates: 0, ...(fighters !== undefined && { fighters }) },
  });
  return inOrbit(
    createMission(applyLoadout(level, [], [], C), {
      orbitSeed: options.seed ?? 1,
      collectedItems: [],
      constants: C,
      combat: K,
      orbitGod: options.god ?? false,
    }),
  );
}

function withFighter(state: MissionState, change: Partial<FighterState>): MissionState {
  const [first, ...rest] = state.orbit.fighters;
  return withState(state, {
    orbit: { ...state.orbit, fighters: [{ ...first!, ...change }, ...rest] },
  });
}

const holding = (state: MissionState, change: Partial<FighterState> = {}) =>
  withFighter(state, {
    active: true,
    x: state.lander.x,
    y: state.lander.y,
    z: -K.FIGHTER_HOLD_Z,
    life: 1,
    cooldown: 10,
    charge: 0,
    lock: null,
    ...change,
  });

describe('fighters in orbit (spec 18.5)', () => {
  it('fills a pool of the size the level asks for, all waiting', () => {
    const state = orbitWith(3);
    expect(state.orbit.fighters).toHaveLength(3);
    expect(state.orbit.fighters.every((fighter) => !fighter.active)).toBe(true);
    expect(state.orbit.bolts).toEqual([]);
  });

  it('leaves a level without fighters, and its obstacles, as they were', () => {
    const none = orbitWith(undefined);
    const zero = orbitWith(0);
    expect(none.orbit.fighters).toEqual([]);
    expect(zero.rng).toEqual(none.rng);
    expect(zero.orbit.pirates).toEqual(none.orbit.pirates);
  });

  it('spawns ahead, within limits around the lander', () => {
    const rng = { state: 7 };
    for (let i = 0; i < 300; i++) {
      const fighter = spawnFighter(rng, K, 10, -5);
      expect(fighter.active).toBe(true);
      expect(-fighter.z).toBeGreaterThanOrEqual(K.FIGHTER_SPAWN_Z_MIN);
      expect(-fighter.z).toBeLessThanOrEqual(K.FIGHTER_SPAWN_Z_MAX);
      expect(Math.abs(fighter.x - 10)).toBeLessThanOrEqual(K.FIGHTER_SPAWN_XY);
      expect(Math.abs(fighter.y + 5)).toBeLessThanOrEqual(K.FIGHTER_SPAWN_XY);
      const post = Math.hypot(fighter.postX, fighter.postY);
      expect(post).toBeGreaterThanOrEqual(K.FIGHTER_POST_MIN);
      expect(post).toBeLessThanOrEqual(K.FIGHTER_SPAWN_XY);
      expect(fighter.x - 10).toBeCloseTo(fighter.postX, 9);
      expect(fighter.cooldown).toBeGreaterThanOrEqual(K.FIGHTER_COOLDOWN_MIN);
      expect(fighter.cooldown).toBeLessThanOrEqual(K.FIGHTER_COOLDOWN_MAX);
    }
  });

  it('enters after the pirates first delay', () => {
    const start = orbitWith(1, { god: true });
    const early = run(start, NO_INPUT, C.PIRATE_FIRST_DELAY_MIN - 0.1).state;
    expect(early.orbit.fighters[0]!.active).toBe(false);
    const late = run(start, NO_INPUT, C.PIRATE_FIRST_DELAY_MAX + 0.1).state;
    expect(late.orbit.fighters[0]!.active).toBe(true);
  });

  it('closes at the orbit speed and then holds ahead of the lander', () => {
    const start = withFighter(orbitWith(1, { god: true }), {
      active: true,
      x: 0,
      y: 0,
      z: -K.FIGHTER_SPAWN_Z_MAX,
      life: 0,
      cooldown: 10,
    });
    const after = stepOnce(start).state.orbit.fighters[0]!;
    expect(after.z).toBeCloseTo(-K.FIGHTER_SPAWN_Z_MAX + C.FORWARD_SPEED / 60, 6);
    const held = run(start, NO_INPUT, 8).state.orbit.fighters[0]!;
    expect(held.z).toBe(-K.FIGHTER_HOLD_Z);
  });

  it('does not charge before it holds', () => {
    const start = withFighter(orbitWith(1, { god: true }), {
      active: true,
      x: 0,
      y: 0,
      z: -K.FIGHTER_SPAWN_Z_MAX,
      life: 0,
      cooldown: 0,
    });
    const { state, events } = stepOnce(start);
    expect(state.orbit.fighters[0]!.charge).toBe(0);
    expect(events.some((event) => event.type === 'FighterCharging')).toBe(false);
  });

  it('drifts toward the lander at its tracking speed', () => {
    const base = orbitWith(1, { god: true });
    const start = holding(base, { x: base.lander.x + 10 });
    const after = run(start, NO_INPUT, 1).state.orbit.fighters[0]!;
    expect(after.x).toBeCloseTo(base.lander.x + 10 - K.FIGHTER_TRACK_SPEED, 6);
  });

  it('holds at its post beside the lander, off its line', () => {
    const base = orbitWith(1, { god: true });
    const center = base.lander.y + C.LANDER_CENTER_HEIGHT;
    const start = holding(base, { x: base.lander.x, y: center, postX: 3, postY: -4 });
    const after = run(start, NO_INPUT, 2).state.orbit.fighters[0]!;
    expect(after.x).toBeCloseTo(base.lander.x + 3, 6);
    expect(after.y).toBeCloseTo(center - 4, 6);
  });

  it('does not overshoot the lander while it tracks', () => {
    const base = orbitWith(1, { god: true });
    const start = holding(base, { x: base.lander.x + 0.01 });
    const after = stepOnce(start).state.orbit.fighters[0]!;
    expect(after.x).toBeCloseTo(base.lander.x, 9);
  });

  it('starts a new cooldown within limits after it fires', () => {
    const start = holding(orbitWith(1, { god: true }), { cooldown: 0 });
    const { state } = run(start, NO_INPUT, K.FIGHTER_CHARGE + 2 / 60);
    const fighter = state.orbit.fighters[0]!;
    expect(state.orbit.bolts).toHaveLength(1);
    expect(fighter.charge).toBe(0);
    expect(fighter.lock).toBeNull();
    expect(fighter.cooldown).toBeGreaterThan(K.FIGHTER_COOLDOWN_MIN - 0.1);
    expect(fighter.cooldown).toBeLessThanOrEqual(K.FIGHTER_COOLDOWN_MAX);
  });

  it('leaves after its maximum life', () => {
    const start = holding(orbitWith(1, { god: true }), { life: K.FIGHTER_MAX_LIFE - 0.05 });
    const { state } = run(start, NO_INPUT, 0.1);
    expect(state.orbit.fighters[0]!.active).toBe(false);
    expect(state.orbit.fighters[0]!.timer).toBeGreaterThan(C.PIRATE_RESPAWN_DELAY_MIN - 0.1);
  });

  it('sends no new fighter after the pirates stop spawning', () => {
    const base = orbitWith(1, { god: true });
    const nearEnd = withState(withFighter(base, { active: false, timer: 0.01 }), {
      orbit: {
        ...base.orbit,
        distance: base.orbit.goal * C.PIRATE_SPAWN_END,
        fighters: [{ ...base.orbit.fighters[0]!, active: false, timer: 0.01 }],
      },
    });
    expect(nearEnd.orbit.fighters[0]!.timer).toBe(0.01);
    const { state } = run(nearEnd, NO_INPUT, 0.5);
    expect(state.orbit.fighters[0]!.active).toBe(false);
  });

  it('moves a bolt straight, and lets it go behind the lander', () => {
    const base = orbitWith(1, { god: true });
    const bolt = { x: 5, y: 5, z: -10, vx: 0, vy: 0, vz: K.FIGHTER_BOLT_SPEED };
    const start = withState(base, { orbit: { ...base.orbit, bolts: [bolt] } });
    const moved = stepOnce(start).state.orbit.bolts[0]!;
    expect(moved.z).toBeCloseTo(-10 + K.FIGHTER_BOLT_SPEED / 60, 9);
    const gone = run(start, NO_INPUT, (10 + C.PIRATE_RECYCLE_Z + 1) / K.FIGHTER_BOLT_SPEED).state;
    expect(gone.orbit.bolts).toEqual([]);
  });

  it('hits a lander that a fast bolt would pass through between two steps', () => {
    const base = orbitWith(1);
    const center = base.lander.y + C.LANDER_CENTER_HEIGHT;
    // One step of the bolt is longer than the two hit spheres together.
    const bolt = { x: base.lander.x, y: center, z: -1, vx: 0, vy: 0, vz: 600 };
    const start = withState(base, { orbit: { ...base.orbit, bolts: [bolt] } });
    const { state } = stepOnce(start);
    expect(state.hp).toBe(base.hp - 1);
  });

  it('misses a lander that moved off the bolt line', () => {
    const base = orbitWith(1);
    const center = base.lander.y + C.LANDER_CENTER_HEIGHT;
    const bolt = {
      x: base.lander.x + K.BOLT_HIT_RADIUS + C.LANDER_HIT_RADIUS + 0.1,
      y: center,
      z: -2,
      vx: 0,
      vy: 0,
      vz: K.FIGHTER_BOLT_SPEED,
    };
    const start = withState(base, { orbit: { ...base.orbit, bolts: [bolt] } });
    const { state } = run(start, NO_INPUT, 0.1);
    expect(state.hp).toBe(base.hp);
  });

  it('cannot hurt the lander in god mode or while it is invulnerable', () => {
    for (const start of [
      orbitWith(1, { god: true }),
      withState(orbitWith(1), { invulnerable: C.INVULNERABLE_TIME }),
    ]) {
      const center = start.lander.y + C.LANDER_CENTER_HEIGHT;
      const bolt = { x: start.lander.x, y: center, z: -1, vx: 0, vy: 0, vz: 120 };
      const { state } = stepOnce(withState(start, { orbit: { ...start.orbit, bolts: [bolt] } }));
      expect(state.hp).toBe(start.hp);
    }
  });

  it('counts a fighter that touches the lander as a pirate', () => {
    const base = orbitWith(1);
    const start = holding(base, {
      x: base.lander.x - 0.5,
      y: base.lander.y + C.LANDER_CENTER_HEIGHT,
      z: 0,
    });
    const { state, events } = stepOnce(start, input({}));
    expect(state.hp).toBe(base.hp - 1);
    expect(events).toContainEqual({ type: 'Damaged', source: 'pirate', hp: base.hp - 1 });
    expect(state.orbit.fighters[0]!.active).toBe(false);
  });

  it('clears fighters and bolts when the entry starts', () => {
    const base = holding(orbitWith(1, { god: true }));
    const bolt = { x: 50, y: 50, z: -50, vx: 0, vy: 0, vz: 120 };
    const atGoal = withState(base, {
      orbit: { ...base.orbit, distance: base.orbit.goal - 0.01, bolts: [bolt] },
    });
    const { state } = stepOnce(atGoal);
    expect(state.phase).toBe('ENTRY');
    expect(state.orbit.fighters).toEqual([]);
    expect(state.orbit.bolts).toEqual([]);
  });

  it('gives the same fighters for the same seed', () => {
    const a = run(orbitWith(3, { god: true, seed: 5 }), NO_INPUT, 10).state;
    const b = run(orbitWith(3, { god: true, seed: 5 }), NO_INPUT, 10).state;
    expect(a.orbit.fighters).toEqual(b.orbit.fighters);
    expect(a.orbit.bolts).toEqual(b.orbit.bolts);
  });
});

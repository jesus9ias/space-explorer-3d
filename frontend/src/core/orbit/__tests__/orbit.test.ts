// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  inOrbit,
  input,
  newMission,
  NO_INPUT,
  run,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { spawnAsteroid, spawnPirate, spheresTouch, wrapAround } from '../orbit';

describe('T-ORB: sphere collision', () => {
  it('touches when the distance is under the sum of radii', () => {
    expect(spheresTouch(0, 0, 0, 1, 1.5, 0, 0, 1)).toBe(true);
  });

  it('does not touch at the sum of radii or beyond', () => {
    expect(spheresTouch(0, 0, 0, 1, 2, 0, 0, 1)).toBe(false);
    expect(spheresTouch(0, 0, 0, 1, 0, 3, 0, 1)).toBe(false);
  });
});

describe('T-ORB: field wrap', () => {
  it('leaves a value inside the field alone', () => {
    expect(wrapAround(50, 0, 60)).toBe(50);
    expect(wrapAround(-60, 0, 60)).toBe(-60);
  });

  it('wraps past either side to the opposite side', () => {
    expect(wrapAround(61, 0, 60)).toBe(-59);
    expect(wrapAround(-61, 0, 60)).toBe(59);
  });

  it('wraps around the center it is given', () => {
    expect(wrapAround(161, 100, 60)).toBe(41);
    expect(wrapAround(10, 100, 35)).toBe(80);
  });
});

describe('T-ORB: spawning', () => {
  it('spawns asteroids within limits', () => {
    const rng = { state: 3 };
    for (let i = 0; i < 300; i++) {
      const a = spawnAsteroid(rng, C, 10, -5, i % 2 === 0);
      expect(Math.abs(a.x - 10)).toBeLessThanOrEqual(C.FIELD_HALF_X);
      expect(Math.abs(a.y + 5)).toBeLessThanOrEqual(C.FIELD_HALF_Y);
      expect(-a.z).toBeLessThanOrEqual(C.ASTEROID_SPAWN_Z_FAR);
      expect(-a.z).toBeGreaterThanOrEqual(
        i % 2 === 0 ? C.ASTEROID_SPAWN_Z_NEAR : C.ASTEROID_RESPAWN_Z_NEAR,
      );
      expect(a.scale).toBeGreaterThanOrEqual(C.ASTEROID_SCALE_MIN);
      expect(a.scale).toBeLessThan(C.ASTEROID_SCALE_MAX);
      expect(a.radius).toBeCloseTo(a.scale * C.ASTEROID_RADIUS_FACTOR, 10);
    }
  });

  it('aims a share of asteroids at the lander', () => {
    const rng = { state: 4 };
    const total = 4000;
    let aimed = 0;
    for (let i = 0; i < total; i++) {
      const a = spawnAsteroid(rng, C, 0, 0, true);
      if (Math.abs(a.x) <= C.AIMED_ASTEROID_SPREAD && Math.abs(a.y) <= C.AIMED_ASTEROID_SPREAD) {
        aimed++;
      }
    }
    // Aimed ones, plus the few random ones that land in that small square.
    expect(aimed / total).toBeGreaterThan(C.AIMED_ASTEROID_CHANCE * 0.8);
    expect(aimed / total).toBeLessThan(C.AIMED_ASTEROID_CHANCE * 1.4);
  });

  it('spawns pirates from the sides, flying at the lander', () => {
    const rng = { state: 5 };
    for (let i = 0; i < 200; i++) {
      const p = spawnPirate(rng, C, 0, 0);
      expect(Math.abs(p.x)).toBeGreaterThanOrEqual(C.PIRATE_SPAWN_X_MIN);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(C.PIRATE_SPAWN_X_MAX);
      expect(p.vx * p.x).toBeLessThan(0);
      expect(Math.hypot(p.vx, p.vy, p.vz)).toBeGreaterThanOrEqual(C.PIRATE_SPEED_MIN);
      expect(Math.hypot(p.vx, p.vy, p.vz)).toBeLessThanOrEqual(C.PIRATE_SPEED_MAX);
      expect(p.active).toBe(true);
    }
  });

  it('gives the same obstacles for the same seed', () => {
    const a = newMission({ orbitSeed: 77 }).orbit;
    const b = newMission({ orbitSeed: 77 }).orbit;
    expect(a).toEqual(b);
  });

  it('gives different obstacles for a different seed', () => {
    expect(newMission({ orbitSeed: 77 }).orbit.asteroids).not.toEqual(
      newMission({ orbitSeed: 78 }).orbit.asteroids,
    );
  });

  it('creates the numbers the level asks for', () => {
    const { asteroids, pirates } = newMission({
      level: { orbit: { duration: 30, asteroids: 12, pirates: 2 } },
    }).orbit;
    expect(asteroids).toHaveLength(12);
    expect(pirates).toHaveLength(2);
  });
});

describe('T-ORB: orbit flight', () => {
  it('sets the goal from the forward speed and the level duration', () => {
    const state = newMission({ level: { orbit: { duration: 30, asteroids: 0, pirates: 0 } } });
    expect(state.orbit.goal).toBe(C.FORWARD_SPEED * 30);
  });

  it('moves up with Space as well as with moveY', () => {
    const start = inOrbit(newMission({ orbitGod: true }));
    expect(run(start, input({ thrust: true }), 1).state.lander.y).toBeGreaterThan(1);
  });

  it('does not go faster up with Space and moveY together', () => {
    const start = inOrbit(newMission({ orbitGod: true }));
    const space = run(start, input({ thrust: true }), 1).state.lander.y;
    const both = run(start, input({ thrust: true, moveY: 1 }), 1).state.lander.y;
    expect(both).toBeCloseTo(space, 10);
  });

  it('skips collisions in god mode', () => {
    const start = inOrbit(newMission({ orbitGod: true }));
    const [first, ...rest] = start.orbit.asteroids;
    const onTop = { ...first!, x: 0, y: 0.9, z: 0 };
    const state = withState(start, { orbit: { ...start.orbit, asteroids: [onTop, ...rest] } });
    expect(stepOnce(state).state.hp).toBe(3);
  });

  it('a shield charge absorbs the hit but still gives knockback and invulnerability', () => {
    const start = inOrbit(newMission({ params: { shieldCharges: 1 } }));
    const [first, ...rest] = start.orbit.asteroids;
    const onTop = { ...first!, x: -0.5, y: 0.9, z: 0 };
    const state = withState(start, { orbit: { ...start.orbit, asteroids: [onTop, ...rest] } });
    const result = stepOnce(state, NO_INPUT);
    expect(result.state.hp).toBe(3);
    expect(result.state.shieldCharges).toBe(0);
    expect(result.state.invulnerable).toBeCloseTo(C.INVULNERABLE_TIME, 10);
    expect(result.state.lander.vx).toBeGreaterThan(0);
    expect(result.events.map((event) => event.type)).toContain('ShieldAbsorbed');
  });

  it('counts down invulnerability', () => {
    const start = withState(inOrbit(newMission({ orbitGod: true })), { invulnerable: 1 });
    expect(run(start, NO_INPUT, 0.5).state.invulnerable).toBeCloseTo(0.5, 6);
  });

  it('stops spawning pirates near the end of the orbit', () => {
    const start = inOrbit(newMission({ orbitGod: true }));
    const late = withState(start, {
      orbit: {
        ...start.orbit,
        distance: start.orbit.goal * 0.96,
        pirates: start.orbit.pirates.map((pirate) => ({ ...pirate, active: false, timer: 0 })),
      },
    });
    const { state } = stepOnce(late);
    expect(state.orbit.pirates.every((pirate) => !pirate.active)).toBe(true);
  });
});

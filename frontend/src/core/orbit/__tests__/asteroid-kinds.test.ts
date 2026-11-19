// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { TEST_VARIETY as V, varietyOrbit } from '../../../../features/support/variety-builder';
import { stepOnce } from '../../../../features/support/mission-builder';
import type { AsteroidState } from '../../mission/types';
import { asteroidTouches, spawnAsteroid } from '../orbit';

const K = V.ASTEROID_KINDS;

function many(mix: Parameters<typeof spawnAsteroid>[5], count = 400, initial = true) {
  const rng = { state: 9 };
  return Array.from({ length: count }, () => spawnAsteroid(rng, C, 10, -5, initial, mix, K));
}

describe('T-ORB: asteroid kinds (spec 19.1)', () => {
  it('spawns the rocks of spec 5.1, with the same draws, when there is no mix', () => {
    const a = { state: 3 };
    const b = { state: 3 };
    for (let i = 0; i < 50; i++) {
      expect(spawnAsteroid(a, C, 0, 0, true, undefined, K)).toEqual(
        spawnAsteroid(b, C, 0, 0, true),
      );
    }
    expect(a).toEqual(b);
  });

  it('draws each kind by its weight', () => {
    const asteroids = many({ pebble: 1, rock: 3 }, 4000);
    const pebbles = asteroids.filter((a) => a.kind === 'pebble').length / asteroids.length;
    expect(pebbles).toBeGreaterThan(0.21);
    expect(pebbles).toBeLessThan(0.29);
    expect(asteroids.every((a) => a.kind === 'pebble' || a.kind === 'rock')).toBe(true);
  });

  it.each(['pebble', 'rock', 'boulder', 'shard'] as const)(
    'spawns a %s within its limits',
    (kind) => {
      const k = K[kind];
      for (const a of many({ [kind]: 1 })) {
        expect(a.kind).toBe(kind);
        expect(a.scale).toBeGreaterThanOrEqual(k.scaleMin);
        expect(a.scale).toBeLessThanOrEqual(k.scaleMax);
        expect(a.radius).toBeCloseTo(a.scale * C.ASTEROID_RADIUS_FACTOR, 10);
        expect(a.stretch ?? 1).toBe(k.stretch);
        expect(a.driftZ).toBeGreaterThanOrEqual(k.driftZMin);
        expect(a.driftZ).toBeLessThanOrEqual(k.driftZMax);
        expect(Math.abs(a.x - 10)).toBeLessThanOrEqual(C.FIELD_HALF_X);
        expect(Math.abs(a.y + 5)).toBeLessThanOrEqual(C.FIELD_HALF_Y);
        expect(-a.z).toBeGreaterThanOrEqual(C.ASTEROID_SPAWN_Z_NEAR);
        expect(-a.z).toBeLessThanOrEqual(C.ASTEROID_SPAWN_Z_FAR);
      }
    },
  );

  it('keeps the drift of a sphere within its kind', () => {
    for (const a of many({ boulder: 1 })) {
      expect(Math.abs(a.driftX)).toBeLessThanOrEqual(K.boulder.driftXY);
      expect(Math.abs(a.driftY)).toBeLessThanOrEqual(K.boulder.driftXY);
    }
  });

  it('sends a shard across on X or Y, and gives it a fixed axis', () => {
    let acrossX = 0;
    const shards = many({ shard: 1 }, 1000);
    for (const a of shards) {
      const fast = [Math.abs(a.driftX), Math.abs(a.driftY)];
      const across = Math.max(...fast);
      const other = Math.min(...fast);
      expect(across).toBeGreaterThanOrEqual(K.shard.crossMin);
      expect(across).toBeLessThanOrEqual(K.shard.crossMax);
      expect(other).toBeLessThanOrEqual(K.shard.driftXY);
      if (Math.abs(a.driftX) === across) acrossX++;
      expect(Math.hypot(a.axisX!, a.axisY!, a.axisZ!)).toBeCloseTo(1, 10);
    }
    expect(acrossX / shards.length).toBeGreaterThan(0.4);
    expect(acrossX / shards.length).toBeLessThan(0.6);
  });

  it('respawns with the recycling distance', () => {
    for (const a of many({ pebble: 1, shard: 1 }, 400, false)) {
      expect(-a.z).toBeGreaterThanOrEqual(C.ASTEROID_RESPAWN_Z_NEAR);
    }
  });
});

describe("T-ORB: the shard's capsule (spec 19.1)", () => {
  const shard: AsteroidState = {
    kind: 'shard',
    x: 0,
    y: 0,
    z: 0,
    scale: 2,
    radius: 1.8,
    stretch: 3.5,
    axisX: 1,
    axisY: 0,
    axisZ: 0,
    driftX: 0,
    driftY: 0,
    driftZ: 0,
  };

  it('hits near its tip, out along its axis', () => {
    // Half-length 1.8 * 2.5 = 4.5, plus the hit radius 1.8, reaches 6.3 u.
    expect(asteroidTouches(shard, 6.2 + 0.8, 0, 0, 0.8)).toBe(true);
    expect(asteroidTouches(shard, 6.4 + 0.8, 0, 0, 0.8)).toBe(false);
  });

  it('is only as thick as its hit radius beside its middle', () => {
    expect(asteroidTouches(shard, 0, 2.5, 0, 0.8)).toBe(true);
    expect(asteroidTouches(shard, 0, 2.7, 0, 0.8)).toBe(false);
  });

  it('treats every other kind, and an asteroid with no kind, as a sphere', () => {
    const rock = { ...shard, kind: undefined, stretch: undefined };
    expect(asteroidTouches(rock, 2.5, 0, 0, 0.8)).toBe(true);
    expect(asteroidTouches(rock, 2.7, 0, 0, 0.8)).toBe(false);
  });

  it('costs HP when its tip reaches the lander', () => {
    const start = varietyOrbit({ asteroids: 1, asteroidMix: { shard: 1 } });
    const centerY = start.lander.y + C.LANDER_CENTER_HEIGHT;
    const tip = { ...shard, x: start.lander.x - 5.5, y: centerY, driftX: 0, driftZ: 0 };
    const state = { ...start, orbit: { ...start.orbit, asteroids: [tip] } };
    expect(stepOnce(state).state.hp).toBe(start.hp - 1);
  });
});

describe('T-ORB: the mix of a mission (spec 19.1)', () => {
  it('spawns and respawns from the level mix', () => {
    const start = varietyOrbit({ asteroids: 20, asteroidMix: { boulder: 1 } }, { god: true });
    expect(start.orbit.asteroids.every((a) => a.kind === 'boulder')).toBe(true);
    const far = start.orbit.asteroids.map((a) => ({ ...a, z: C.ASTEROID_RECYCLE_Z + 1 }));
    const next = stepOnce({ ...start, orbit: { ...start.orbit, asteroids: far } }).state;
    expect(next.orbit.asteroids.every((a) => a.kind === 'boulder' && a.z < 0)).toBe(true);
  });

  it('gives the same asteroids for the same seed', () => {
    const orbit = { asteroids: 20, asteroidMix: { pebble: 1, shard: 1 } };
    expect(varietyOrbit(orbit, { seed: 5 }).orbit).toEqual(varietyOrbit(orbit, { seed: 5 }).orbit);
  });
});

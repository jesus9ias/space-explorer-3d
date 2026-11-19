// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { LEVELS } from '../levels';
import { levelSchema } from '../schema';
import type { WorldType } from '../types';
import { ORBIT_MIX_BY_WORLD } from '../worlds';

/** Spec 19.4: asteroids, pirates, fighters and aggression, by level id. */
const ORBITS: Record<number, [number, number, number, number]> = {
  1: [25, 1, 0, 0],
  2: [30, 2, 0, 0.1],
  3: [40, 1, 0, 0.1],
  4: [18, 6, 0, 0.5],
  5: [34, 3, 0, 0.3],
  6: [42, 4, 0, 0.3],
  7: [20, 7, 0, 0.6],
  8: [48, 5, 0, 0.4],
  9: [60, 3, 0, 0.3],
  10: [30, 9, 0, 0.7],
  11: [55, 7, 0, 0.5],
  12: [50, 9, 0, 0.7],
  13: [55, 6, 2, 0.4],
  14: [58, 6, 2, 0.45],
  15: [30, 4, 6, 0.7],
  16: [60, 7, 3, 0.5],
  17: [62, 7, 3, 0.55],
  18: [35, 6, 7, 0.8],
  19: [65, 7, 4, 0.6],
  20: [66, 8, 4, 0.65],
  21: [40, 6, 8, 0.9],
  22: [70, 8, 5, 0.7],
  23: [72, 8, 6, 0.75],
  24: [45, 6, 9, 1],
};

/** Spec 19.1: pebble, rock, boulder and shard weights, by world. */
const MIX: Record<WorldType, [number, number, number, number]> = {
  verdant: [0.3, 0.7, 0, 0],
  volcanic: [0.2, 0.4, 0.4, 0],
  frozen: [0.2, 0.3, 0, 0.5],
  desert: [0.5, 0.5, 0, 0],
  oceanic: [0.3, 0.6, 0, 0.1],
  barren: [0, 0.6, 0.4, 0],
  toxic: [0.3, 0.5, 0, 0.2],
  crystalline: [0.3, 0.1, 0, 0.6],
  storm: [0.5, 0.4, 0.1, 0],
  metallic: [0.1, 0.4, 0.3, 0.2],
};

const weights = (mix: Partial<Record<string, number>> | undefined) =>
  ['pebble', 'rock', 'boulder', 'shard'].map((kind) => mix?.[kind] ?? 0);

describe('T-CON: the orbit of each level (spec 19.4)', () => {
  it.each(LEVELS.map((level) => [level.name, level] as const))(
    '%s matches the table',
    (_n, level) => {
      const [asteroids, pirates, fighters, aggression] = ORBITS[level.id]!;
      expect(level.orbit.asteroids).toBe(asteroids);
      expect(level.orbit.pirates).toBe(pirates);
      expect(level.orbit.fighters ?? 0).toBe(fighters);
      expect(level.orbit.aggression ?? 0).toBe(aggression);
    },
  );

  it('gives each level the mix of its world (spec 19.1)', () => {
    for (const level of LEVELS) {
      expect(weights(level.orbit.asteroidMix), level.name).toEqual(MIX[level.worldType]);
    }
  });

  it('keeps the mix by world of the table', () => {
    for (const [world, mix] of Object.entries(MIX)) {
      expect(weights(ORBIT_MIX_BY_WORLD[world as WorldType]), world).toEqual(mix);
    }
  });
});

describe('T-CON: the schema of the orbit (spec 19.6)', () => {
  const withOrbit = (orbit: object) =>
    levelSchema.safeParse(
      createFixtureLevel({
        id: 1,
        orbit: { duration: 45, asteroids: 30, pirates: 3, ...orbit },
      }),
    );

  it('accepts a mix and an aggression', () => {
    expect(withOrbit({ asteroidMix: { pebble: 1, shard: 0.5 }, aggression: 0.6 }).success).toBe(
      true,
    );
    expect(withOrbit({}).success).toBe(true);
  });

  it('rejects a negative weight, a mix with nothing in it and an unknown kind', () => {
    expect(withOrbit({ asteroidMix: { rock: -1, pebble: 2 } }).success).toBe(false);
    expect(withOrbit({ asteroidMix: { rock: 0 } }).success).toBe(false);
    expect(withOrbit({ asteroidMix: { comet: 1 } }).success).toBe(false);
  });

  it('rejects an aggression outside 0 and 1', () => {
    expect(withOrbit({ aggression: -0.1 }).success).toBe(false);
    expect(withOrbit({ aggression: 1.1 }).success).toBe(false);
  });
});

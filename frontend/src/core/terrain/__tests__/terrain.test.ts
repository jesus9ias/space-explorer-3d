// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import {
  buildPatchHeights,
  craterDepth,
  digCrater,
  groundY,
  planetHeight,
  seaHeight,
  type Crater,
} from '../terrain';

const level = createFixtureLevel();
const crater = (x: number, z: number, depth: number, r = 6): Crater => ({ x, z, r, depth });

describe('T-TER: planetHeight', () => {
  it('is deterministic per seed', () => {
    const direction: [number, number, number] = [0.3, 0.8, 0.5];
    expect(planetHeight(level, direction)).toBe(planetHeight(createFixtureLevel(), direction));
  });

  it('changes with the seed', () => {
    const direction: [number, number, number] = [0.3, 0.8, 0.5];
    expect(planetHeight(level, direction)).not.toBe(
      planetHeight(createFixtureLevel({ seed: level.seed + 1 }), direction),
    );
  });

  it('varies across the planet', () => {
    expect(planetHeight(level, [1, 0, 0])).not.toBe(planetHeight(level, [0, 1, 0]));
  });
});

describe('T-TER: groundY', () => {
  it('is deterministic per seed and point', () => {
    expect(groundY(level, [], 12, -7)).toBe(groundY(createFixtureLevel(), [], 12, -7));
  });

  it('matches the planet height at the landing point, plus detail noise', () => {
    const detailLimit = 5 + 1.2;
    const expected = planetHeight(level, level.landingDir) * level.amp;
    expect(Math.abs(groundY(level, [], 0, 0) - expected)).toBeLessThanOrEqual(detailLimit);
  });

  it('follows the local frame smoothly around the landing point', () => {
    expect(Math.abs(groundY(level, [], 1, 0) - groundY(level, [], 0, 0))).toBeLessThan(2);
    expect(Math.abs(groundY(level, [], 0, 1) - groundY(level, [], 0, 0))).toBeLessThan(2);
  });

  it('gives X and Z different directions', () => {
    expect(groundY(level, [], 80, 0)).not.toBe(groundY(level, [], 0, 80));
  });

  it('drops by the crater depth', () => {
    const flat = groundY(level, [], 10, 10);
    expect(groundY(level, [crater(10, 10, 4)], 10, 10)).toBeCloseTo(flat - 4, 10);
  });
});

describe('T-TER: seaHeight', () => {
  it('converts the sea level to metres', () => {
    expect(seaHeight(createFixtureLevel({ seaLevel: 0.1, amp: 50 }))).toBeCloseTo(5, 10);
  });
});

describe('T-TER: craterDepth', () => {
  it('is the full depth at the center', () => {
    expect(craterDepth([crater(0, 0, 3)], 0, 0)).toBeCloseTo(3, 10);
  });

  it('follows depth * (1 - d² / r²) inside the radius', () => {
    expect(craterDepth([crater(0, 0, 4, 6)], 3, 0)).toBeCloseTo(4 * (1 - 9 / 36), 10);
  });

  it('is 0 at the edge', () => {
    expect(craterDepth([crater(0, 0, 3, 6)], 6, 0)).toBe(0);
  });

  it('is 0 outside', () => {
    expect(craterDepth([crater(0, 0, 3, 6)], 7, 0)).toBe(0);
  });

  it('adds up overlapping craters', () => {
    expect(craterDepth([crater(0, 0, 3), crater(0, 0, 2)], 0, 0)).toBeCloseTo(5, 10);
  });
});

describe('T-TER: digCrater', () => {
  it('starts a new crater', () => {
    expect(digCrater([], 5, 6, 1.5, 6, 2.5)).toEqual([{ x: 5, z: 6, r: 6, depth: 1.5 }]);
  });

  it('deepens a crater within the merge distance', () => {
    const result = digCrater([crater(5, 6, 1)], 6, 6, 0.5, 6, 2.5);
    expect(result).toEqual([crater(5, 6, 1.5)]);
  });

  it('starts another crater outside the merge distance', () => {
    expect(digCrater([crater(5, 6, 1)], 8, 6, 0.5, 6, 2.5)).toHaveLength(2);
  });

  it('does not change its input', () => {
    const craters = [crater(5, 6, 1)];
    digCrater(craters, 5, 6, 1, 6, 2.5);
    expect(craters).toEqual([crater(5, 6, 1)]);
  });
});

describe('T-TER: terrain patch', () => {
  it('samples groundY, craters included', () => {
    const craters = [crater(10, 20, 3)];
    const heights = buildPatchHeights(level, craters, 10, 20, 40, 4);
    expect(heights).toHaveLength(25);
    // The vertex in the middle of a 5 x 5 grid is the patch center.
    expect(heights[12]).toBeCloseTo(groundY(level, craters, 10, 20), 3);
    // Row 0, column 0 is the corner with the lowest X and Z.
    expect(heights[0]).toBeCloseTo(groundY(level, craters, -10, 0), 3);
  });

  it('leaves groundY unchanged when it regenerates', () => {
    const craters = [crater(10, 20, 3)];
    const before = groundY(level, craters, 10, 20);
    buildPatchHeights(level, craters, 100, -50, 400, 180);
    expect(groundY(level, craters, 10, 20)).toBe(before);
  });
});

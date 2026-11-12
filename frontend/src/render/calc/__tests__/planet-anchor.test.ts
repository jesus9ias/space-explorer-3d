// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import { groundDirection } from '../../../core/terrain/terrain';
import { planetFrame } from '../planet-anchor';

type Vec3 = readonly [number, number, number];
const level = createFixtureLevel();
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

describe('T-RENDER: planetFrame', () => {
  it('is orthonormal, far from the landing point too', () => {
    for (const [x, z] of [
      [0, 0],
      [450, -380],
    ] as const) {
      const { right, up, forward } = planetFrame(level, x, z);
      expect(Math.hypot(...right)).toBeCloseTo(1, 10);
      expect(Math.hypot(...up)).toBeCloseTo(1, 10);
      expect(Math.hypot(...forward)).toBeCloseTo(1, 10);
      expect(dot(right, up)).toBeCloseTo(0, 10);
      expect(dot(forward, up)).toBeCloseTo(0, 10);
      expect(dot(right, forward)).toBeCloseTo(0, 10);
    }
  });

  it('points up along the direction under the lander', () => {
    const { up } = planetFrame(level, 320, 150);
    const direction = groundDirection(level, 320, 150);
    expect(up[0]).toBeCloseTo(direction[0], 10);
    expect(up[1]).toBeCloseTo(direction[1], 10);
    expect(up[2]).toBeCloseTo(direction[2], 10);
  });

  it('follows the mapping: right is +X on the ground and forward is +Z', () => {
    const { right, forward } = planetFrame(level, 320, 150);
    const here = groundDirection(level, 320, 150);
    const towardX = minus(groundDirection(level, 321, 150), here);
    const towardZ = minus(groundDirection(level, 320, 151), here);
    expect(dot(right, towardX)).toBeGreaterThan(0.9 * Math.hypot(...towardX));
    expect(dot(forward, towardZ)).toBeGreaterThan(0.9 * Math.hypot(...towardZ));
  });

  it('is right-handed, like the world', () => {
    const { right, up, forward } = planetFrame(level, -200, 90);
    // right x up = forward, as X x Y = Z
    const cross: Vec3 = [
      right[1] * up[2] - right[2] * up[1],
      right[2] * up[0] - right[0] * up[2],
      right[0] * up[1] - right[1] * up[0],
    ];
    expect(dot(cross, forward)).toBeCloseTo(1, 10);
  });
});

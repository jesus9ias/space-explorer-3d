// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import { groundDirection, groundY, planetHeight } from '../terrain';

type Vec3 = readonly [number, number, number];
const level = createFixtureLevel();
const length = ([x, y, z]: Vec3) => Math.hypot(x, y, z);

describe('T-TER: groundDirection', () => {
  it('is the landing direction at the origin', () => {
    const [x, y, z] = groundDirection(level, 0, 0);
    const scale = length(level.landingDir);
    expect(x).toBeCloseTo(level.landingDir[0] / scale, 10);
    expect(y).toBeCloseTo(level.landingDir[1] / scale, 10);
    expect(z).toBeCloseTo(level.landingDir[2] / scale, 10);
  });

  it('is a unit vector anywhere', () => {
    expect(length(groundDirection(level, 640, -910))).toBeCloseTo(1, 10);
  });

  it('is the direction groundY samples, so the sphere and the patch share their heights', () => {
    const detailLimit = 5 + 1.2;
    for (const [x, z] of [
      [0, 0],
      [300, -120],
      [-950, 700],
    ] as const) {
      const expected = planetHeight(level, groundDirection(level, x, z)) * level.amp;
      expect(Math.abs(groundY(level, [], x, z) - expected)).toBeLessThanOrEqual(detailLimit);
    }
  });

  it('turns with the local frame: +X and +Z lean in different directions', () => {
    const [ox, oy, oz] = groundDirection(level, 0, 0);
    const [xx, xy, xz] = groundDirection(level, 100, 0);
    const [zx, zy, zz] = groundDirection(level, 0, 100);
    const dx: Vec3 = [xx - ox, xy - oy, xz - oz];
    const dz: Vec3 = [zx - ox, zy - oy, zz - oz];
    const dot = dx[0] * dz[0] + dx[1] * dz[1] + dx[2] * dz[2];
    expect(Math.abs(dot)).toBeLessThan(0.1 * length(dx) * length(dz));
  });
});

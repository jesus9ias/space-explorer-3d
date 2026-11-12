// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import { groundDirection, groundY } from '../../../core/terrain/terrain';
import { CAP, buildCap } from '../cap';
import { hexToLinear, rampColor } from '../color-ramp';
import { needsRecenter } from '../patch';

const level = createFixtureLevel();
const palette = level.palette.map(hexToLinear);
const SIZE = 200;
const RES = 8;
const COUNT = (RES + 1) ** 2;

const build = (craters: Parameters<typeof buildCap>[1] = [], cx = 0, cz = 0) =>
  buildCap(level, craters, cx, cz, SIZE, RES, palette);

describe('T-RENDER: buildCap', () => {
  it('has one vertex per grid point, with an opaque color', () => {
    const cap = build();
    expect(cap.positions).toHaveLength(COUNT * 3);
    expect(cap.normals).toHaveLength(COUNT * 3);
    expect(cap.colors).toHaveLength(COUNT * 3);
  });

  it('puts each vertex on the sphere through the mapping, at the height of the patch', () => {
    const cap = build([], 500, -300);
    const spacing = SIZE / RES;
    for (const [row, column] of [
      [0, 0],
      [4, 4],
      [RES, 3],
    ] as const) {
      const x = 500 + column * spacing - SIZE / 2;
      const z = -300 + row * spacing - SIZE / 2;
      const i = (row * (RES + 1) + column) * 3;
      const [dx, dy, dz] = groundDirection(level, x, z);
      const radius = level.radius + groundY(level, [], x, z);
      expect(cap.positions[i]).toBeCloseTo(dx * radius, 3);
      expect(cap.positions[i + 1]).toBeCloseTo(dy * radius, 3);
      expect(cap.positions[i + 2]).toBeCloseTo(dz * radius, 3);
    }
  });

  it('gives unit normals that point out of the planet', () => {
    const { normals, positions } = build([], 500, -300);
    for (let i = 0; i < COUNT; i++) {
      const [nx, ny, nz] = [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!];
      const [px, py, pz] = [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 4);
      expect((nx * px + ny * py + nz * pz) / Math.hypot(px, py, pz)).toBeGreaterThan(0.5);
    }
  });

  it('colors the ground with the same ramp as the patch', () => {
    const { colors } = build();
    const center = Math.floor(RES / 2);
    const i = (center * (RES + 1) + center) * 3;
    const [r, g, b] = rampColor(groundY(level, [], 0, 0) / level.amp, level.seaLevel, palette);
    expect(colors[i]).toBeCloseTo(r, 6);
    expect(colors[i + 1]).toBeCloseTo(g, 6);
    expect(colors[i + 2]).toBeCloseTo(b, 6);
  });

  it('sinks and darkens a dug crater, like the patch', () => {
    const crater = [{ x: 0, z: 0, r: 30, depth: 3 }];
    const center = Math.floor(RES / 2);
    const i = (center * (RES + 1) + center) * 3;
    const flat = build();
    const dug = build(crater);
    const radius = (cap: typeof flat) =>
      Math.hypot(cap.positions[i]!, cap.positions[i + 1]!, cap.positions[i + 2]!);
    expect(radius(dug)).toBeCloseTo(radius(flat) - 3, 3);
    expect(dug.colors[i]).toBeCloseTo(palette[4]![0], 4);
    expect(dug.colors[i + 1]).toBeCloseTo(palette[4]![1], 4);
    expect(dug.colors[i + 2]).toBeCloseTo(palette[4]![2], 4);
  });
});

describe('T-RENDER: cap layout', () => {
  it('is 2 km wide, sampled every 12.5 m (spec 9.2)', () => {
    expect(CAP.size).toBe(2000);
    expect(CAP.size / CAP.resolution).toBeCloseTo(12.5, 10);
  });

  it('keeps its fading disc inside the square, however far the lander is from its center', () => {
    const offset = CAP.size / 2 - CAP.recenterMargin;
    expect(offset).toBeGreaterThan(0);
    expect(CAP.opaqueRadius).toBeLessThan(CAP.fadeRadius);
    expect(CAP.fadeRadius + offset).toBeLessThanOrEqual(CAP.size / 2);
  });

  it('is rebuilt once the lander is 110 m from its center (spec 9.2)', () => {
    expect(needsRecenter(110, 0, 0, 0, CAP.size, CAP.recenterMargin)).toBe(false);
    expect(needsRecenter(111, 0, 0, 0, CAP.size, CAP.recenterMargin)).toBe(true);
  });

  it('hides the cut of the icosphere: the fog has closed inside the opaque disc at 120 m (D-65)', () => {
    expect(CAP.opaqueRadius).toBeGreaterThan(431);
  });
});

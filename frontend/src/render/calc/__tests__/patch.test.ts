// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../../../features/support/fixture-level';
import { digCrater, groundY } from '../../../core/terrain/terrain';
import { hexToLinear } from '../color-ramp';
import { buildPatch, edgeAlpha, needsRecenter, updatePatchRegion } from '../patch';

const level = createFixtureLevel();
const palette = level.palette.map(hexToLinear);
const SIZE = 40;
const RES = 8;
const COUNT = (RES + 1) ** 2;

const build = (craters: Parameters<typeof buildPatch>[1] = [], cx = 0, cz = 0) =>
  buildPatch(level, craters, cx, cz, SIZE, RES, palette);

describe('T-RENDER: buildPatch', () => {
  it('has one vertex per grid point', () => {
    const patch = build();
    expect(patch.positions).toHaveLength(COUNT * 3);
    expect(patch.normals).toHaveLength(COUNT * 3);
    expect(patch.colors).toHaveLength(COUNT * 4);
  });

  it('places vertices on the ground, around the center', () => {
    const patch = build([], 10, 20);
    // Row 0, column 0 is the corner with the lowest X and Z.
    expect(patch.positions[0]).toBe(-10);
    expect(patch.positions[2]).toBe(0);
    expect(patch.positions[1]).toBeCloseTo(groundY(level, [], -10, 0), 3);
  });

  it('follows the same layout as a plane rotated to lie flat', () => {
    const patch = build();
    const secondColumn = 3;
    const secondRow = (RES + 1) * 3;
    expect(patch.positions[secondColumn]! - patch.positions[0]!).toBe(SIZE / RES);
    expect(patch.positions[secondRow + 2]! - patch.positions[2]!).toBe(SIZE / RES);
  });

  it('gives unit normals that point up', () => {
    const { normals } = build();
    for (let i = 0; i < COUNT; i++) {
      const [x, y, z] = [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!];
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 4);
      expect(y).toBeGreaterThan(0);
    }
  });

  it('tilts the normal away from rising ground', () => {
    const crater = [{ x: 0, z: 0, r: 15, depth: 8 }];
    const { normals } = buildPatch(level, crater, 0, 0, SIZE, RES, palette);
    // In a crater, right of the center, the ground rises toward +X: the normal leans to -X.
    const center = Math.floor(RES / 2);
    const right = (center * (RES + 1) + center + 2) * 3;
    const flat = buildPatch(level, [], 0, 0, SIZE, RES, palette).normals;
    expect(normals[right]!).toBeLessThan(flat[right]!);
  });

  it('fades the alpha toward the edge', () => {
    const { colors } = build();
    const center = Math.floor(RES / 2);
    expect(colors[(center * (RES + 1) + center) * 4 + 3]).toBe(1);
    expect(colors[3]).toBe(0);
  });

  it('darkens a dug crater toward the rock color', () => {
    const crater = [{ x: 0, z: 0, r: 6, depth: 3 }];
    const center = Math.floor(RES / 2);
    const i = (center * (RES + 1) + center) * 4;
    const { colors } = build(crater);
    expect(colors[i]).toBeCloseTo(palette[4]![0], 4);
    expect(colors[i + 1]).toBeCloseTo(palette[4]![1], 4);
    expect(colors[i + 2]).toBeCloseTo(palette[4]![2], 4);
  });
});

describe('T-RENDER: edgeAlpha', () => {
  it('is opaque in the middle and clear at the edge', () => {
    expect(edgeAlpha(0, 0, 400)).toBe(1);
    expect(edgeAlpha(100, 0, 400)).toBe(1);
    expect(edgeAlpha(196, 0, 400)).toBe(0);
    expect(edgeAlpha(164, 0, 400)).toBeGreaterThan(0);
    expect(edgeAlpha(164, 0, 400)).toBeLessThan(1);
  });
});

describe('T-RENDER: updatePatchRegion', () => {
  const dug = digCrater([], 2, -3, 3, 6, 2.5);

  it('gives the same result as a full rebuild', () => {
    const patch = build();
    updatePatchRegion(patch, level, dug, 0, 0, SIZE, RES, palette, 2, -3, 6);
    const full = build(dug);
    for (let i = 0; i < patch.positions.length; i++) {
      expect(patch.positions[i]).toBeCloseTo(full.positions[i]!, 3);
    }
    for (let i = 0; i < patch.colors.length; i++) {
      expect(patch.colors[i]).toBeCloseTo(full.colors[i]!, 3);
    }
    for (let i = 0; i < patch.normals.length; i++) {
      expect(patch.normals[i]).toBeCloseTo(full.normals[i]!, 3);
    }
  });

  it('reports only the rows that changed', () => {
    const patch = build();
    const range = updatePatchRegion(patch, level, dug, 0, 0, SIZE, RES, palette, 2, -3, 6);
    expect(range.firstVertex).toBeGreaterThan(0);
    expect(range.firstVertex % (RES + 1)).toBe(0);
    expect(range.vertexCount).toBeLessThan(COUNT);
    expect(range.vertexCount % (RES + 1)).toBe(0);
  });

  it('does nothing for a crater outside the patch', () => {
    const patch = build();
    const before = patch.positions.slice();
    const range = updatePatchRegion(patch, level, [], 0, 0, SIZE, RES, palette, 500, 500, 6);
    expect(range.vertexCount).toBe(0);
    expect(patch.positions).toEqual(before);
  });
});

describe('T-RENDER: needsRecenter', () => {
  it('stays until the lander nears the edge', () => {
    expect(needsRecenter(100, 0, 0, 0, 400, 90)).toBe(false);
    expect(needsRecenter(0, 110, 0, 0, 400, 90)).toBe(false);
  });

  it('asks for a new patch past the margin, on either axis', () => {
    expect(needsRecenter(111, 0, 0, 0, 400, 90)).toBe(true);
    expect(needsRecenter(0, -111, 0, 0, 400, 90)).toBe(true);
    expect(needsRecenter(211, 100, 100, 100, 400, 90)).toBe(true);
  });
});

import type { LevelConfig } from '../../content/types';
import { craterDepth, groundY, type Crater } from '../../core/terrain/terrain';
import { smoothstep } from './camera';
import { rampColor, type Rgb } from './color-ramp';

const ROCK_INDEX = 4;
const CRATER_COLOR_DEPTH = 1.5;
const EDGE_FADE_START = 0.33;
const EDGE_FADE_END = 0.49;

export interface PatchArrays {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
}

export interface VertexRange {
  firstVertex: number;
  vertexCount: number;
}

/** Fades the patch out toward its edge, so it melts into the sphere below (spec 9.3). */
export function edgeAlpha(x: number, z: number, size: number): number {
  return 1 - smoothstep(Math.hypot(x, z), size * EDGE_FADE_START, size * EDGE_FADE_END);
}

export function needsRecenter(
  landerX: number,
  landerZ: number,
  centerX: number,
  centerZ: number,
  size: number,
  margin: number,
): boolean {
  const limit = size / 2 - margin;
  return Math.abs(landerX - centerX) > limit || Math.abs(landerZ - centerZ) > limit;
}

interface Grid {
  level: LevelConfig;
  craters: readonly Crater[];
  centerX: number;
  centerZ: number;
  size: number;
  resolution: number;
  palette: readonly Rgb[];
}

function setVertex(patch: PatchArrays, grid: Grid, row: number, column: number): void {
  const { level, craters, centerX, centerZ, size, resolution, palette } = grid;
  const spacing = size / resolution;
  const localX = column * spacing - size / 2;
  const localZ = row * spacing - size / 2;
  const x = centerX + localX;
  const z = centerZ + localZ;
  const y = groundY(level, craters, x, z);
  const i = row * (resolution + 1) + column;

  patch.positions[i * 3] = x;
  patch.positions[i * 3 + 1] = y;
  patch.positions[i * 3 + 2] = z;

  patch.colors.set(groundColor(level, craters, palette, x, z, y), i * 4);
  patch.colors[i * 4 + 3] = edgeAlpha(localX, localZ, size);
}

/** The ramp's color at a ground height, darkened toward rock where a crater was dug. */
export function groundColor(
  level: LevelConfig,
  craters: readonly Crater[],
  palette: readonly Rgb[],
  x: number,
  z: number,
  y: number,
): Rgb {
  const [r, g, b] = rampColor(y / level.amp, level.seaLevel, palette);
  const rock = palette[ROCK_INDEX]!;
  const dug = Math.min(1, craterDepth(craters, x, z) / CRATER_COLOR_DEPTH);
  return [r + (rock[0] - r) * dug, g + (rock[1] - g) * dug, b + (rock[2] - b) * dug];
}

function setNormal(patch: PatchArrays, grid: Grid, row: number, column: number): void {
  const { size, resolution } = grid;
  const stride = resolution + 1;
  const heightAt = (r: number, c: number) => patch.positions[(r * stride + c) * 3 + 1]!;
  const left = Math.max(0, column - 1);
  const right = Math.min(resolution, column + 1);
  const near = Math.max(0, row - 1);
  const far = Math.min(resolution, row + 1);
  const spacing = size / resolution;

  const slopeX = (heightAt(row, right) - heightAt(row, left)) / ((right - left) * spacing);
  const slopeZ = (heightAt(far, column) - heightAt(near, column)) / ((far - near) * spacing);
  const length = Math.hypot(slopeX, 1, slopeZ);
  const i = (row * stride + column) * 3;
  patch.normals[i] = -slopeX / length;
  patch.normals[i + 1] = 1 / length;
  patch.normals[i + 2] = -slopeZ / length;
}

export function buildPatch(
  level: LevelConfig,
  craters: readonly Crater[],
  centerX: number,
  centerZ: number,
  size: number,
  resolution: number,
  palette: readonly Rgb[],
): PatchArrays {
  const count = (resolution + 1) ** 2;
  const patch: PatchArrays = {
    positions: new Float32Array(count * 3),
    normals: new Float32Array(count * 3),
    colors: new Float32Array(count * 4),
  };
  const grid: Grid = { level, craters, centerX, centerZ, size, resolution, palette };
  for (let row = 0; row <= resolution; row++) {
    for (let column = 0; column <= resolution; column++) setVertex(patch, grid, row, column);
  }
  for (let row = 0; row <= resolution; row++) {
    for (let column = 0; column <= resolution; column++) setNormal(patch, grid, row, column);
  }
  return patch;
}

/**
 * Updates only the vertices around a crater, in place, and reports the rows to upload.
 * Recalculating everything per frame while digging cost 15 ms in the POC (spec 10.1).
 */
export function updatePatchRegion(
  patch: PatchArrays,
  level: LevelConfig,
  craters: readonly Crater[],
  centerX: number,
  centerZ: number,
  size: number,
  resolution: number,
  palette: readonly Rgb[],
  x: number,
  z: number,
  radius: number,
): VertexRange {
  const spacing = size / resolution;
  const stride = resolution + 1;
  const toColumn = (value: number) => (value - centerX + size / 2) / spacing;
  const toRow = (value: number) => (value - centerZ + size / 2) / spacing;
  const clampIndex = (value: number) => Math.min(resolution, Math.max(0, value));

  const rawFirstColumn = Math.floor(toColumn(x - radius));
  const rawLastColumn = Math.ceil(toColumn(x + radius));
  const rawFirstRow = Math.floor(toRow(z - radius));
  const rawLastRow = Math.ceil(toRow(z + radius));
  if (
    rawLastColumn < 0 ||
    rawFirstColumn > resolution ||
    rawLastRow < 0 ||
    rawFirstRow > resolution
  ) {
    return { firstVertex: 0, vertexCount: 0 };
  }

  const firstColumn = clampIndex(rawFirstColumn);
  const lastColumn = clampIndex(rawLastColumn);
  const firstRow = clampIndex(rawFirstRow);
  const lastRow = clampIndex(rawLastRow);
  const grid: Grid = { level, craters, centerX, centerZ, size, resolution, palette };

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      setVertex(patch, grid, row, column);
    }
  }
  // A normal depends on its neighbors, so the ring just outside changes too.
  const normalFirstRow = clampIndex(firstRow - 1);
  const normalLastRow = clampIndex(lastRow + 1);
  for (let row = normalFirstRow; row <= normalLastRow; row++) {
    for (let column = clampIndex(firstColumn - 1); column <= clampIndex(lastColumn + 1); column++) {
      setNormal(patch, grid, row, column);
    }
  }
  return {
    firstVertex: normalFirstRow * stride,
    vertexCount: (normalLastRow - normalFirstRow + 1) * stride,
  };
}

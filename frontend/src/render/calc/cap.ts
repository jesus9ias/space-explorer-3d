import type { LevelConfig } from '../../content/types';
import { groundDirection, groundY, type Crater } from '../../core/terrain/terrain';
import type { Rgb } from './color-ramp';
import { groundColor } from './patch';

/** The detail cap between the patch and the sphere (spec 9.2 and 9.3). */
export const CAP = {
  /** Metres across. */
  size: 2000,
  /** Segments per side: 12.5 m between vertices. */
  resolution: 160,
  /** Opaque out to here from the lander, in metres. */
  opaqueRadius: 700,
  /** Fully faded out from here. */
  fadeRadius: 850,
  /** Rebuilt once the lander is `size / 2 - recenterMargin` from the center: 110 m. */
  recenterMargin: 890,
} as const;

export interface CapArrays {
  /** In the planet's own coordinates: on the sphere, through the mapping of `groundY`. */
  positions: Float32Array;
  normals: Float32Array;
  /** RGB. The fade around the lander is the shader's. */
  colors: Float32Array;
}

/** A square of the terrain around a local point, placed on the sphere with the patch's heights. */
export function buildCap(
  level: LevelConfig,
  craters: readonly Crater[],
  centerX: number,
  centerZ: number,
  size: number,
  resolution: number,
  palette: readonly Rgb[],
): CapArrays {
  const stride = resolution + 1;
  const count = stride * stride;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const spacing = size / resolution;

  for (let row = 0; row <= resolution; row++) {
    for (let column = 0; column <= resolution; column++) {
      const x = centerX + column * spacing - size / 2;
      const z = centerZ + row * spacing - size / 2;
      const y = groundY(level, craters, x, z);
      const [dx, dy, dz] = groundDirection(level, x, z);
      const radius = level.radius + y;
      const i = (row * stride + column) * 3;
      positions[i] = dx * radius;
      positions[i + 1] = dy * radius;
      positions[i + 2] = dz * radius;
      colors.set(groundColor(level, craters, palette, x, z, y), i);
    }
  }

  // The normal of each vertex comes from its neighbors along X and along Z, as in the patch.
  const at = (row: number, column: number, axis: number) =>
    positions[(row * stride + column) * 3 + axis]!;
  for (let row = 0; row <= resolution; row++) {
    const near = Math.max(0, row - 1);
    const far = Math.min(resolution, row + 1);
    for (let column = 0; column <= resolution; column++) {
      const left = Math.max(0, column - 1);
      const right = Math.min(resolution, column + 1);
      const tx = [0, 1, 2].map((axis) => at(row, right, axis) - at(row, left, axis));
      const tz = [0, 1, 2].map((axis) => at(far, column, axis) - at(near, column, axis));
      // forward x right points out of the planet, as Z x X = Y.
      let nx = tz[1]! * tx[2]! - tz[2]! * tx[1]!;
      let ny = tz[2]! * tx[0]! - tz[0]! * tx[2]!;
      let nz = tz[0]! * tx[1]! - tz[1]! * tx[0]!;
      const length = Math.hypot(nx, ny, nz) || 1;
      nx /= length;
      ny /= length;
      nz /= length;
      const i = (row * stride + column) * 3;
      normals[i] = nx;
      normals[i + 1] = ny;
      normals[i + 2] = nz;
    }
  }
  return { positions, normals, colors };
}

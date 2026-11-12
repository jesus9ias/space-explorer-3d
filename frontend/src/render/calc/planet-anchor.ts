import type { LevelConfig } from '../../content/types';
import { groundDirection } from '../../core/terrain/terrain';

type Vec3 = readonly [number, number, number];

/** The sphere's tangent frame under a local point, in the planet's own coordinates. */
export interface PlanetFrame {
  /** Where +X of the flat world points on the sphere. */
  right: Vec3;
  /** Out of the planet: the direction `groundY` samples there. */
  up: Vec3;
  /** Where +Z of the flat world points on the sphere. */
  forward: Vec3;
}

const STEP = 1;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / length, v[1] / length, v[2] / length];
}

/**
 * The frame that anchors the planet under the lander (spec 9.3): turned so that `up` points
 * at +Y and `right` at +X, the sphere agrees with the flat world around that point.
 */
export function planetFrame(level: LevelConfig, x: number, z: number): PlanetFrame {
  const up = groundDirection(level, x, z);
  const towardX = sub(groundDirection(level, x + STEP, z), groundDirection(level, x - STEP, z));
  const lean = dot(towardX, up);
  const right = normalize([
    towardX[0] - up[0] * lean,
    towardX[1] - up[1] * lean,
    towardX[2] - up[2] * lean,
  ]);
  return { right, up, forward: cross(right, up) };
}

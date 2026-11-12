import {
  createNoise2D,
  createNoise3D,
  type NoiseFunction2D,
  type NoiseFunction3D,
} from 'simplex-noise';
import type { LevelConfig } from '../../content/types';
import { nextRandom } from '../random';

type Vec3 = readonly [number, number, number];

export interface Crater {
  x: number;
  z: number;
  r: number;
  depth: number;
}

const OCTAVES = 6;
const GAIN = 0.5;
const LACUNARITY = 2;
const HEIGHT_SCALE = 1.6;
const DETAIL_LARGE = { frequency: 0.02, amplitude: 5 };
const DETAIL_SMALL = { frequency: 0.08, amplitude: 1.2 };

interface PlanetField {
  noise3: NoiseFunction3D;
  noise2: NoiseFunction2D;
  base: Vec3;
  u: Vec3;
  v: Vec3;
}

// The field is derived from the level alone, so caching it keeps every function here pure.
const fields = new WeakMap<LevelConfig, PlanetField>();

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/** Rotates a vector with the rotation that takes +Y to the base direction. */
function fromYToBase([x, y, z]: Vec3, [bx, by, bz]: Vec3): Vec3 {
  const scale = 1 / (1 + by);
  const kx = bz;
  const kz = -bx;
  // k x v, then k x (k x v)
  const cx = -kz * y;
  const cy = kz * x - kx * z;
  const cz = kx * y;
  const ccx = -kz * cy;
  const ccy = kz * cx - kx * cz;
  const ccz = kx * cy;
  return [x + cx + ccx * scale, y + cy + ccy * scale, z + cz + ccz * scale];
}

function fieldOf(level: LevelConfig): PlanetField {
  const cached = fields.get(level);
  if (cached) return cached;

  const rng = { state: level.seed };
  const random = () => nextRandom(rng);
  const noise3 = createNoise3D(random);
  const noise2 = createNoise2D(random);
  const base = normalize(level.landingDir);
  const isSouthPole = base[1] < -0.999999;
  const field: PlanetField = {
    noise3,
    noise2,
    base,
    u: isSouthPole ? [1, 0, 0] : fromYToBase([1, 0, 0], base),
    v: isSouthPole ? [0, 0, -1] : fromYToBase([0, 0, 1], base),
  };
  fields.set(level, field);
  return field;
}

function heightFromNoise(noise3: NoiseFunction3D, level: LevelConfig, [x, y, z]: Vec3): number {
  let frequency = level.freq;
  let amplitude = 1;
  let sum = 0;
  let total = 0;
  for (let octave = 0; octave < OCTAVES; octave++) {
    sum += amplitude * noise3(x * frequency, y * frequency, z * frequency);
    total += amplitude;
    amplitude *= GAIN;
    frequency *= LACUNARITY;
  }
  return (sum / total) * HEIGHT_SCALE;
}

/** Normalized height of the planet in a direction (spec 9.2). */
export function planetHeight(level: LevelConfig, direction: Vec3): number {
  return heightFromNoise(fieldOf(level).noise3, level, normalize(direction));
}

/** The planet's 2D noise in -1 to 1, shared by the terrain detail and the wind. */
export function planetNoise(level: LevelConfig, x: number, y: number): number {
  return fieldOf(level).noise2(x, y);
}

/** The liquid's height in metres (spec 5.3). */
export function seaHeight(level: LevelConfig): number {
  return level.seaLevel * level.amp;
}

export function craterDepth(craters: readonly Crater[], x: number, z: number): number {
  let depth = 0;
  for (const crater of craters) {
    const k = ((x - crater.x) ** 2 + (z - crater.z) ** 2) / (crater.r * crater.r);
    if (k < 1) depth += crater.depth * (1 - k);
  }
  return depth;
}

/**
 * The direction of the sphere that a local point maps to, through the tangent frame of the
 * landing point (spec 9.2). The sphere, its cap and the patch all sample it.
 */
export function groundDirection(level: LevelConfig, x: number, z: number): Vec3 {
  const { base, u, v } = fieldOf(level);
  const dx = x / level.radius;
  const dz = z / level.radius;
  return normalize([
    base[0] + u[0] * dx + v[0] * dz,
    base[1] + u[1] * dx + v[1] * dz,
    base[2] + u[2] * dx + v[2] * dz,
  ]);
}

/** Ground height in metres at a local point, craters included. */
export function groundY(
  level: LevelConfig,
  craters: readonly Crater[],
  x: number,
  z: number,
): number {
  const { noise2, noise3 } = fieldOf(level);
  return (
    heightFromNoise(noise3, level, groundDirection(level, x, z)) * level.amp +
    noise2(x * DETAIL_LARGE.frequency, z * DETAIL_LARGE.frequency) * DETAIL_LARGE.amplitude +
    noise2(x * DETAIL_SMALL.frequency, z * DETAIL_SMALL.frequency) * DETAIL_SMALL.amplitude -
    craterDepth(craters, x, z)
  );
}

/** Deepens the crater within mergeDistance of the point, or starts a new one. */
export function digCrater(
  craters: readonly Crater[],
  x: number,
  z: number,
  amount: number,
  radius: number,
  mergeDistance: number,
): Crater[] {
  const index = craters.findIndex(
    (crater) => Math.hypot(crater.x - x, crater.z - z) < mergeDistance,
  );
  if (index === -1) return [...craters, { x, z, r: radius, depth: amount }];
  return craters.map((crater, i) =>
    i === index ? { ...crater, depth: crater.depth + amount } : crater,
  );
}

/**
 * Ground heights of a square patch, row by row from the lowest Z, each row from the lowest X.
 * It holds (resolution + 1)² values.
 */
export function buildPatchHeights(
  level: LevelConfig,
  craters: readonly Crater[],
  centerX: number,
  centerZ: number,
  size: number,
  resolution: number,
): Float32Array {
  const heights = new Float32Array((resolution + 1) ** 2);
  const spacing = size / resolution;
  const startX = centerX - size / 2;
  const startZ = centerZ - size / 2;
  for (let row = 0; row <= resolution; row++) {
    for (let column = 0; column <= resolution; column++) {
      heights[row * (resolution + 1) + column] = groundY(
        level,
        craters,
        startX + column * spacing,
        startZ + row * spacing,
      );
    }
  }
  return heights;
}

/**
 * Whether the segment from a to b clears the ground, craters included, sampled every `step`
 * metres and ignoring `margin` metres at each end (spec 18.5).
 */
export function lineIsClear(
  level: LevelConfig,
  craters: readonly Crater[],
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  step: number,
  margin: number,
): boolean {
  const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  if (length <= 2 * margin) return true;
  const samples = Math.max(1, Math.ceil((length - 2 * margin) / step));
  for (let i = 0; i <= samples; i++) {
    const t = (margin + ((length - 2 * margin) * i) / samples) / length;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (groundY(level, craters, x, z) > a.y + (b.y - a.y) * t) return false;
  }
  return true;
}

import type { Rgb } from './color-ramp';

const HAZE_FLOOR = 100;
const FOG_NEAR = { low: 60, high: 2500 };
const FOG_FAR = { low: 170, high: 8000 };
const SHELL_FADE_RANGE = 200;
const PLANET_VISIBLE_ABOVE = 120;

export interface Atmosphere {
  /** 0 near the ground, 1 at the edge of space. */
  k: number;
  fogNear: number;
  fogFar: number;
  starOpacity: number;
  shellOpacity: number;
  planetVisible: boolean;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** Sky, haze and stars follow the altitude continuously (spec 9.3). */
export function atmosphereAt(y: number, startAltitude: number): Atmosphere {
  const k = clamp01((y - HAZE_FLOOR) / (startAltitude - HAZE_FLOOR));
  return {
    k,
    fogNear: lerp(FOG_NEAR.low, FOG_NEAR.high, k),
    fogFar: lerp(FOG_FAR.low, FOG_FAR.high, k),
    starOpacity: k,
    shellOpacity: clamp01((y - HAZE_FLOOR) / SHELL_FADE_RANGE),
    planetVisible: y > PLANET_VISIBLE_ABOVE,
  };
}

export function skyColorAt([r, g, b]: Rgb, k: number): Rgb {
  return [r * (1 - k), g * (1 - k), b * (1 - k)];
}

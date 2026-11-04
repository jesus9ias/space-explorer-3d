export const CAMERA_BLEND_LOW = 12;
export const CAMERA_BLEND_HIGH = 80;
export const CHASE_BACK = 16;
export const CHASE_UP = 8;
export const TOP_VIEW_UP = 25;
const CLEARANCE = 1.5;
// Every 2 m of the 16 m behind the lander: a crater rim is narrow, and can fall between samples.
const SAMPLES = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

export function smoothstep(value: number, low: number, high: number): number {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

/** 0 is the chase view near the ground, 1 is the top view high up (spec 9.3). */
export function cameraBlend(altitude: number): number {
  return smoothstep(altitude, CAMERA_BLEND_LOW, CAMERA_BLEND_HIGH);
}

/** The chase camera's height: it rises until no hill stands between it and the lander. */
export function chaseCameraHeight(
  landerY: number,
  landerZ: number,
  groundAt: (x: number, z: number) => number,
  landerX = 0,
): number {
  let height = landerY + CHASE_UP;
  for (const fraction of SAMPLES) {
    const clear = groundAt(landerX, landerZ + CHASE_BACK * fraction) + CLEARANCE;
    height = Math.max(height, landerY + CLEARANCE + (clear - landerY - CLEARANCE) / fraction);
  }
  return height;
}

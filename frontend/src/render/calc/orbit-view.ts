const PARALLAX_RANGE = 200;
const BELOW = 0.75;
const FAR = 5;
const NEAR = 1.6;

/** The planet follows the lander with a little parallax, so it stays in view (spec 5.1). */
export function planetOrbitOffset(
  landerX: number,
  landerY: number,
  progress: number,
  radius: number,
): { x: number; y: number; z: number } {
  const follow = (value: number) => value - PARALLAX_RANGE * Math.tanh(value / PARALLAX_RANGE);
  return {
    x: follow(landerX),
    y: follow(landerY) - radius * BELOW,
    z: -(radius * FAR + (radius * NEAR - radius * FAR) * progress),
  };
}

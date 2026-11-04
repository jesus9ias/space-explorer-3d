/** The generator's whole state, so it can live inside MissionState. */
export interface RandomState {
  state: number;
}

/** mulberry32. Advances the state and returns a value in [0, 1). */
export function nextRandom(rng: RandomState): number {
  const a = (rng.state + 0x6d2b79f5) | 0;
  rng.state = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomBetween(rng: RandomState, min: number, max: number): number {
  return min + (max - min) * nextRandom(rng);
}

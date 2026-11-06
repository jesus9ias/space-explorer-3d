import { smoothstep } from './camera';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** How far along its duration a shot is. */
export function shotProgress(elapsedMs: number, durationMs: number): number {
  return clamp01(elapsedMs / durationMs);
}

/** How much of the picture is covered in black, at the start and at the end of a shot. */
export function shotBlackness(
  elapsedMs: number,
  timing: { durationMs: number; fadeOut: boolean },
  fadeMs: number,
): number {
  const entering = 1 - clamp01(elapsedMs / fadeMs);
  if (!timing.fadeOut) return entering;
  const leaving = clamp01((elapsedMs - (timing.durationMs - fadeMs)) / fadeMs);
  return Math.max(entering, leaving);
}

export interface WormholeEntry {
  /** From the start of the way, 0, to the wormhole, 1. */
  travel: number;
  /** How long the ship looks along its way. */
  stretch: number;
  scale: number;
  flash: number;
  holeOpen: number;
}

const ARRIVAL = 0.72;
const VANISHED = 0.74;
const STRETCH = 6;
const FLASH_END = 0.86;
const HOLE_CLOSED_FROM = 0.78;

/** The ship goes faster and faster, stretches and disappears, and the wormhole closes behind it. */
export function wormholeEntry(progress: number): WormholeEntry {
  const k = clamp01(progress);
  const way = clamp01(k / ARRIVAL);
  const stretching = smoothstep(k, ARRIVAL * 0.5, ARRIVAL);
  const flashRise = smoothstep(k, ARRIVAL - 0.03, VANISHED);
  const flashFall = 1 - smoothstep(k, VANISHED, FLASH_END);
  return {
    travel: way * way * way,
    stretch: 1 + STRETCH * stretching,
    scale: 1 - smoothstep(k, ARRIVAL - 0.06, VANISHED),
    flash: flashRise * flashFall,
    holeOpen: 1 - smoothstep(k, HOLE_CLOSED_FROM, 1),
  };
}

const RELIT_DARKNESS = 0.55;

/** How much of the city has gone dark, over the blackout. */
export function blackoutAt(progress: number): number {
  return smoothstep(progress, 0.05, 0.95);
}

/** How much of the city is still dark, when its first windows come back in the ending. */
export function relightAt(progress: number): number {
  return 1 - (1 - RELIT_DARKNESS) * smoothstep(progress, 0.15, 0.95);
}

const SIGNAL_LIGHTS = 3;

/** How many lights of the bay's signal are green. */
export function signalGreens(progress: number): number {
  return Math.min(SIGNAL_LIGHTS, Math.floor(clamp01(progress) * (SIGNAL_LIGHTS + 0.001)));
}

/** A value that moves from one end to the other and eases in and out. */
export function easeBetween(from: number, to: number, progress: number): number {
  return from + (to - from) * smoothstep(progress, 0, 1);
}

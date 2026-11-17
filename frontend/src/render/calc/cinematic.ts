import { smoothstep } from './camera';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** How far along its duration a shot is. */
export function shotProgress(elapsedMs: number, durationMs: number): number {
  return clamp01(elapsedMs / durationMs);
}

/** How much of the picture is covered in black, at the start and at the end of a shot. */
export function shotBlackness(
  elapsedMs: number,
  timing: { durationMs: number; fadeOut: boolean; fadeIn?: boolean; blackMs?: number },
  fadeMs: number,
): number {
  const shown = elapsedMs - (timing.blackMs ?? 0);
  const entering = timing.fadeIn === false ? 0 : 1 - clamp01(shown / fadeMs);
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

/** How much of the city has gone dark, over the blackout. */
export function blackoutAt(progress: number): number {
  return smoothstep(progress, 0.05, 0.95);
}

/** How much of the city is still dark, as it lights up again at the end of the story. */
export function relightDarkness(progress: number): number {
  return 1 - smoothstep(progress, 0.08, 0.85);
}

const LIGHTS_FROM = 0.08;
const LIGHTS_TO = 0.8;
/** How long one light takes to come on, as a share of the shot. */
const LIGHT_RISE = 0.08;

/**
 * How bright one of Earth's lights is. Its threshold, from 0 to 1, says when its turn comes, and
 * once on it stays on.
 */
export function lightLevel(progress: number, threshold: number): number {
  const turn = LIGHTS_FROM + clamp01(threshold) * (LIGHTS_TO - LIGHTS_FROM);
  return clamp01((progress - turn) / LIGHT_RISE);
}

const SIGNAL_LIGHTS = 3;
/** Keeps a sum of tenths from falling a hair short of the last light. */
const LIGHT_EPSILON = 0.001;

/** How many of a row of lights are on, one more at each equal step of the progress. */
export function lightsOn(progress: number, count: number): number {
  return Math.min(count, Math.floor(clamp01(progress) * (count + LIGHT_EPSILON)));
}

/** How many lights of the bay's signal are green. */
export function signalGreens(progress: number): number {
  return lightsOn(progress, SIGNAL_LIGHTS);
}

/** A value that moves from one end to the other and eases in and out. */
export function easeBetween(from: number, to: number, progress: number): number {
  return from + (to - from) * smoothstep(progress, 0, 1);
}

export type Point = readonly [number, number, number];

/** Mixes two points of the same kind, with a progress that the caller has already shaped. */
export const between = (from: Point, to: Point, k: number): [number, number, number] => [
  from[0] + (to[0] - from[0]) * k,
  from[1] + (to[1] - from[1]) * k,
  from[2] + (to[2] - from[2]) * k,
];

const STARS_FROM = 0.35;

/** How visible the stars over the city are: its glow hides them until the blackout. */
export function starsOut(darkness: number): number {
  return smoothstep(clamp01(darkness), STARS_FROM, 1);
}

const BEACON_PERIOD_SECONDS = 1.6;
/** The share of the period that the flash lasts. */
const BEACON_FLASH = 0.1;

/** Whether a beacon on a tower is lit: one short flash a period, shifted by its phase. */
export function beaconLevel(seconds: number, phase: number): number {
  const cycle = seconds / BEACON_PERIOD_SECONDS + phase;
  return cycle - Math.floor(cycle) < BEACON_FLASH ? 1 : 0;
}

/** How far on either side of its turn a block takes to go dark. */
const BLOCK_EDGE = 0.02;

/** How lit a block of the city is, given how far the blackout has gone and the block's turn. */
export function blockLit(darkness: number, turn: number): number {
  return 1 - smoothstep(darkness, turn - BLOCK_EDGE, turn + BLOCK_EDGE);
}

export interface DeparturePath {
  ship: Point;
  camera: Point;
  look: Point;
}

/** Where the ship starts, behind the camera's plane, and how far it goes. */
const DEPARTURE_FROM = -200;
const DEPARTURE_TRAVEL = 1100;
const DEPARTURE_CLIMB = 30;
const DEPARTURE_CAMERA_FROM: Point = [-115, 42, 0];
const DEPARTURE_CAMERA_TO: Point = [-150, 58, -60];
/** The camera looks a little above the ship's middle, at its windows. */
const DEPARTURE_LOOK_LIFT = 10;

/**
 * The ship passes close by the camera, which turns with it, and then shrinks into the distance.
 * It only ever moves forward.
 */
export function departurePath(progress: number): DeparturePath {
  const k = clamp01(progress);
  const travel = k * k;
  const ship: Point = [0, DEPARTURE_CLIMB * travel, DEPARTURE_FROM + DEPARTURE_TRAVEL * travel];
  return {
    ship,
    camera: between(DEPARTURE_CAMERA_FROM, DEPARTURE_CAMERA_TO, smoothstep(k, 0.3, 1)),
    look: [ship[0], ship[1] + DEPARTURE_LOOK_LIFT, ship[2]],
  };
}

export interface LanderExit {
  /** The signal's way to green, from 0 to 1. */
  signal: number;
  /** How open the door is. */
  door: number;
  /** How far along its way out the lander is. */
  out: number;
  /** How much the camera has left the ship to follow the lander. */
  follow: number;
}

const EXIT_SIGNAL_TO = 0.22;
const EXIT_DOOR_FROM = 0.24;
const EXIT_DOOR_TO = 0.44;
const EXIT_OUT_FROM = 0.42;
const EXIT_FOLLOW_FROM = 0.5;
const EXIT_FOLLOW_TO = 0.9;

/** The signal turns green, then the door opens, then the lander flies out and the camera follows. */
export function landerExit(progress: number): LanderExit {
  const k = clamp01(progress);
  const way = smoothstep(k, EXIT_OUT_FROM, 1);
  return {
    signal: smoothstep(k, 0, EXIT_SIGNAL_TO),
    door: smoothstep(k, EXIT_DOOR_FROM, EXIT_DOOR_TO),
    out: way * way,
    follow: smoothstep(k, EXIT_FOLLOW_FROM, EXIT_FOLLOW_TO),
  };
}

/** Where the ship starts on its way home, far ahead of the camera, and how far it goes. */
const ARRIVAL_FROM = 900;
const ARRIVAL_TRAVEL = 1100;
const ARRIVAL_DESCENT = 30;
const ARRIVAL_CAMERA_FROM: Point = [-150, 58, 60];
const ARRIVAL_CAMERA_TO: Point = [-115, 42, 0];

/**
 * The framing of the departure the other way (spec 8.2): the ship comes from far away, passes
 * close by the camera, which turns with it, and goes on toward Earth. It only ever moves forward.
 */
export function arrivalPath(progress: number): DeparturePath {
  const k = clamp01(progress);
  const travel = k * (2 - k);
  const ship: Point = [0, ARRIVAL_DESCENT * (1 - travel), ARRIVAL_FROM - ARRIVAL_TRAVEL * travel];
  return {
    ship,
    camera: between(ARRIVAL_CAMERA_FROM, ARRIVAL_CAMERA_TO, smoothstep(k, 0, 0.7)),
    look: [ship[0], ship[1] + DEPARTURE_LOOK_LIFT, ship[2]],
  };
}

export interface HomeWormhole {
  open: number;
  /** From its violet, 0, to a warm white, 1. */
  warmth: number;
  /** The progress of the ship's entry, as `wormholeEntry` takes it. */
  entry: number;
}

const HOME_OPEN_TO = 0.3;
const HOME_WARM_FROM = 0.25;
const HOME_WARM_TO = 0.45;

/** The wormhole home opens, its light turns warm, and only then does it take the ship in. */
export function homeWormhole(progress: number): HomeWormhole {
  const k = clamp01(progress);
  return {
    open: smoothstep(k, 0, HOME_OPEN_TO),
    warmth: smoothstep(k, HOME_WARM_FROM, HOME_WARM_TO),
    entry: clamp01((k - HOME_WARM_TO) / (1 - HOME_WARM_TO)),
  };
}

export interface FireworkBurst {
  /** Which burst since the start of the shot. */
  index: number;
  /** How long ago it was launched. */
  ageMs: number;
}

/** The latest firework of a shot that launches one at each interval, from its start. */
export function fireworkBurst(elapsedMs: number, everyMs: number): FireworkBurst {
  const index = Math.floor(Math.max(0, elapsedMs) / everyMs);
  return { index, ageMs: Math.max(0, elapsedMs) - index * everyMs };
}

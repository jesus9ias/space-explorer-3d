import { LAUNCH, LAUNCH_SECONDS } from '../../content/launch';
import { smoothstep } from './camera';

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

/** Close behind the lander, and higher than in orbit, so that it sits below the planet in the door. */
export const BAY_CAMERA: CameraPose = { x: 0, y: 3.8, z: 9, lookX: 0, lookY: 0.3, lookZ: -30 };

const ORBIT_CAMERA_UP = 2.6;
const ORBIT_CAMERA_BACK = 10;
const ORBIT_LOOK_UP = 0.5;
const ORBIT_LOOK_AHEAD = -30;

export function orbitCamera(landerX: number, landerY: number): CameraPose {
  return {
    x: landerX,
    y: landerY + ORBIT_CAMERA_UP,
    z: ORBIT_CAMERA_BACK,
    lookX: landerX,
    lookY: landerY + ORBIT_LOOK_UP,
    lookZ: ORBIT_LOOK_AHEAD,
  };
}

/** From the view of the bay to the orbit camera, over the exit. */
export function launchCamera(exit: number): CameraPose {
  const to = orbitCamera(0, 0);
  const k = smoothstep(exit, 0, 1);
  const mix = (a: number, b: number) => a * (1 - k) + b * k;
  return {
    x: mix(BAY_CAMERA.x, to.x),
    y: mix(BAY_CAMERA.y, to.y),
    z: mix(BAY_CAMERA.z, to.z),
    lookX: mix(BAY_CAMERA.lookX, to.lookX),
    lookY: mix(BAY_CAMERA.lookY, to.lookY),
    lookZ: mix(BAY_CAMERA.lookZ, to.lookZ),
  };
}

/** The time along the launch's timeline, which a shorter departure enters partway (D-45). */
const launchTime = (phaseTime: number, departureTime: number) =>
  LAUNCH_SECONDS - departureTime + phaseTime;

/** How far the arms of the cradle have opened: they let go on the hold after the third green light. */
export function cradleRelease(phaseTime: number, departureTime: number): number {
  const from = LAUNCH.doorSeconds + LAUNCH.lightSeconds * LAUNCH.lights;
  return smoothstep(launchTime(phaseTime, departureTime), from, from + LAUNCH.holdSeconds);
}

/** How far out the gangway is: it draws back into the wall while the door opens. */
export function gangwayOut(phaseTime: number, departureTime: number): number {
  return 1 - smoothstep(launchTime(phaseTime, departureTime), 0, LAUNCH.doorSeconds);
}

/** How far the bay has moved back past the lander: constant acceleration up to the orbit's speed. */
export function bayDistance(exit: number, speed: number, seconds: number): number {
  return ((speed * seconds) / 2) * exit * exit;
}

/** What is left to fly, by which the obstacles are drawn further away during the launch. */
export function distanceToFly(exit: number, speed: number, seconds: number): number {
  return bayDistance(1, speed, seconds) - bayDistance(exit, speed, seconds);
}

export interface LanderPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  roll: number;
  /** Pitches first, then banks around the line of flight. */
  order: 'ZXY';
}

const LYING_PITCH = -Math.PI / 2;
const PITCH_PER_SPEED = 0.01;
const ROLL_PER_SPEED = 0.02;

/**
 * Lying down, with the top forward and the engine toward the camera. The model's feet are at its
 * origin, so the origin moves to keep the center on the collision sphere (spec 5.1).
 */
export function orbitLanderPose(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  centerHeight: number,
): LanderPose {
  const pitch = LYING_PITCH + vy * PITCH_PER_SPEED;
  const roll = -vx * ROLL_PER_SPEED;
  return {
    x: x + centerHeight * Math.cos(pitch) * Math.sin(roll),
    y: y + centerHeight - centerHeight * Math.cos(pitch) * Math.cos(roll),
    z: z - centerHeight * Math.sin(pitch),
    pitch,
    roll,
    order: 'ZXY',
  };
}

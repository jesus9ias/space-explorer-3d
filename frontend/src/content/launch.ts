/** The steps of the launch from the bay, in seconds (spec 5.1). */
export const LAUNCH = {
  doorSeconds: 2,
  lightSeconds: 0.8,
  lights: 3,
  holdSeconds: 0.4,
  exitSeconds: 2.2,
};

export const LAUNCH_SECONDS =
  LAUNCH.doorSeconds +
  LAUNCH.lightSeconds * LAUNCH.lights +
  LAUNCH.holdSeconds +
  LAUNCH.exitSeconds;

export interface LaunchProgress {
  /** How far the door has opened, from 0 to 1. */
  door: number;
  greenLights: number;
  /** How far the lander has flown out, from 0 to 1. */
  exit: number;
}

// Sums of tenths of a second fall a hair short of a step's boundary.
const EPSILON = 1e-9;

const fraction = (value: number) => (value > 1 - EPSILON ? 1 : Math.max(0, value));

/**
 * Where the launch is. It reads the time left, so a shorter departure is the end of the same
 * timeline: the door already open and the lights already green.
 */
export function launchProgress(phaseTime: number, departureTime: number): LaunchProgress {
  const t = LAUNCH_SECONDS - departureTime + phaseTime;
  const afterDoor = t - LAUNCH.doorSeconds;
  const exitStart = LAUNCH_SECONDS - LAUNCH.exitSeconds;
  return {
    door: fraction(t / LAUNCH.doorSeconds),
    greenLights: Math.min(
      LAUNCH.lights,
      Math.max(0, Math.floor((afterDoor + EPSILON) / LAUNCH.lightSeconds)),
    ),
    exit: fraction((t - exitStart) / LAUNCH.exitSeconds),
  };
}

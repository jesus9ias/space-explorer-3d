// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LAUNCH, LAUNCH_SECONDS, launchProgress } from '../launch';

const full = (phaseTime: number) => launchProgress(phaseTime, LAUNCH_SECONDS);
const short = (phaseTime: number) => launchProgress(phaseTime, LAUNCH.exitSeconds);

describe('T-LAUNCH: the timeline', () => {
  it('adds up its steps', () => {
    expect(LAUNCH_SECONDS).toBeCloseTo(
      LAUNCH.doorSeconds +
        LAUNCH.lightSeconds * LAUNCH.lights +
        LAUNCH.holdSeconds +
        LAUNCH.exitSeconds,
      10,
    );
  });

  it('starts with the door closed, the lights red and the lander in the bay', () => {
    expect(full(0)).toEqual({ door: 0, greenLights: 0, exit: 0 });
  });

  it('opens the door before any light changes', () => {
    expect(full(LAUNCH.doorSeconds / 2)).toEqual({ door: 0.5, greenLights: 0, exit: 0 });
    expect(full(LAUNCH.doorSeconds)).toEqual({ door: 1, greenLights: 0, exit: 0 });
  });

  it.each([
    [1, 0],
    [2, 1],
    [3, 2],
  ])('has one more green light after %i intervals, not before', (lights, before) => {
    const at = LAUNCH.doorSeconds + LAUNCH.lightSeconds * lights;
    expect(full(at - 0.01).greenLights).toBe(before);
    expect(full(at).greenLights).toBe(lights);
  });

  it('holds with three green lights before the lander moves', () => {
    const allGreen = LAUNCH.doorSeconds + LAUNCH.lightSeconds * LAUNCH.lights;
    expect(full(allGreen + LAUNCH.holdSeconds / 2)).toEqual({ door: 1, greenLights: 3, exit: 0 });
  });

  it('finishes the exit at the end of the departure', () => {
    expect(full(LAUNCH_SECONDS - LAUNCH.exitSeconds / 2).exit).toBeCloseTo(0.5, 10);
    expect(full(LAUNCH_SECONDS).exit).toBe(1);
  });

  it('stays in range outside the timeline', () => {
    expect(full(-1)).toEqual({ door: 0, greenLights: 0, exit: 0 });
    expect(full(LAUNCH_SECONDS + 1)).toEqual({ door: 1, greenLights: 3, exit: 1 });
  });
});

describe('T-LAUNCH: the short launch', () => {
  it('starts with the door open and the lights green', () => {
    expect(short(0)).toEqual({ door: 1, greenLights: 3, exit: 0 });
  });

  it('goes through the same exit', () => {
    expect(short(LAUNCH.exitSeconds / 2).exit).toBeCloseTo(0.5, 10);
    expect(short(LAUNCH.exitSeconds).exit).toBe(1);
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LAUNCH, LAUNCH_SECONDS } from '../../../content/launch';
import { cradleRelease, gangwayOut } from '../launch-view';

const FULL = LAUNCH_SECONDS;
/** The short launch of a restart: door open and lights green (D-45). */
const SHORT = LAUNCH.exitSeconds + 1;
const thirdGreen = LAUNCH.doorSeconds + LAUNCH.lightSeconds * LAUNCH.lights;
const exitStart = FULL - LAUNCH.exitSeconds;

describe('T-RENDER: the arms of the cradle', () => {
  it('hold the lander until the third light is green', () => {
    expect(cradleRelease(0, FULL)).toBe(0);
    expect(cradleRelease(thirdGreen - 0.01, FULL)).toBe(0);
  });

  it('are open by the time the exit starts, and stay open', () => {
    expect(cradleRelease(exitStart, FULL)).toBe(1);
    expect(cradleRelease(FULL, FULL)).toBe(1);
  });

  it('open during the hold without going back', () => {
    let last = 0;
    for (let t = thirdGreen; t <= exitStart; t += 0.02) {
      const open = cradleRelease(t, FULL);
      expect(open).toBeGreaterThanOrEqual(last);
      last = open;
    }
    expect(cradleRelease((thirdGreen + exitStart) / 2, FULL)).toBeGreaterThan(0);
  });

  it('are already open on the short launch', () => {
    expect(cradleRelease(0, SHORT)).toBe(1);
  });
});

describe('T-RENDER: the gangway', () => {
  it('reaches the lander before the launch and draws back while the door opens', () => {
    expect(gangwayOut(0, FULL)).toBe(1);
    expect(gangwayOut(LAUNCH.doorSeconds / 2, FULL)).toBeGreaterThan(0);
    expect(gangwayOut(LAUNCH.doorSeconds / 2, FULL)).toBeLessThan(1);
    expect(gangwayOut(LAUNCH.doorSeconds, FULL)).toBe(0);
    expect(gangwayOut(FULL, FULL)).toBe(0);
  });

  it('is already back on the short launch', () => {
    expect(gangwayOut(0, SHORT)).toBe(0);
  });
});

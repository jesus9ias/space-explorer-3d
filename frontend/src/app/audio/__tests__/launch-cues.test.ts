// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SIGNAL_RATE } from '../../../content/audio';
import { LAUNCH, LAUNCH_SECONDS } from '../../../content/launch';
import { launchCues, NO_LAUNCH_TIME } from '../launch-cues';

const DT = 1 / 60;
const full = (now: number, before: number) => launchCues(now, LAUNCH_SECONDS, before);

describe('T-LAUNCH: sounds', () => {
  it('opens the door on the first step of a full launch', () => {
    expect(full(DT, NO_LAUNCH_TIME)).toEqual([{ id: 'bay_door', rate: 1 }]);
  });

  it('is silent between steps', () => {
    expect(full(1, 1 - DT)).toEqual([]);
  });

  it.each([
    [1, SIGNAL_RATE.green],
    [2, SIGNAL_RATE.green],
    [3, SIGNAL_RATE.allGreen],
  ])('beeps when light %i turns green', (light, rate) => {
    const at = LAUNCH.doorSeconds + LAUNCH.lightSeconds * light;
    expect(full(at, at - DT)).toEqual([{ id: 'signal', rate }]);
  });

  it('lights the engine when the exit starts', () => {
    const at = LAUNCH_SECONDS - LAUNCH.exitSeconds;
    expect(full(at + DT, at - DT)).toEqual([{ id: 'ignition', rate: 1 }]);
  });

  it('plays only the ignition on a short launch', () => {
    expect(launchCues(DT, LAUNCH.exitSeconds, NO_LAUNCH_TIME)).toEqual([
      { id: 'ignition', rate: 1 },
    ]);
  });

  it('starts over when the phase time goes back, as in a restart during the launch', () => {
    expect(launchCues(DT, LAUNCH.exitSeconds, 1)).toEqual([{ id: 'ignition', rate: 1 }]);
  });
});

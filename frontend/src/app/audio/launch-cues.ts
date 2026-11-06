import { SIGNAL_RATE } from '../../content/audio';
import { LAUNCH, launchProgress } from '../../content/launch';
import type { Cue } from './cues';

/** The phase time before the first step of a launch. */
export const NO_LAUNCH_TIME = -1;

/**
 * The launch has no game events, because its steps are not rules: they come from the phase time.
 * A phase time going back means a new launch.
 */
export function launchCues(phaseTime: number, departureTime: number, lastPhaseTime: number): Cue[] {
  const now = launchProgress(phaseTime, departureTime);
  const fresh = lastPhaseTime < 0 || phaseTime < lastPhaseTime;

  if (fresh) {
    if (now.exit > 0) return [{ id: 'ignition', rate: 1 }];
    return now.door < 1 ? [{ id: 'bay_door', rate: 1 }] : [];
  }

  const before = launchProgress(lastPhaseTime, departureTime);
  const cues: Cue[] = [];
  if (now.greenLights > before.greenLights) {
    const rate = now.greenLights === LAUNCH.lights ? SIGNAL_RATE.allGreen : SIGNAL_RATE.green;
    cues.push({ id: 'signal', rate });
  }
  if (now.exit > 0 && before.exit === 0) cues.push({ id: 'ignition', rate: 1 });
  return cues;
}

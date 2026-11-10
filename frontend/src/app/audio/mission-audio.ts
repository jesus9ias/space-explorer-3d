import type { TrackId } from '../../content/types';
import type { GameEvent } from '../../core/mission/events';
import type { MissionState } from '../../core/mission/types';
import type { AudioDirector } from './audio-director';
import { cuesFor, NEW_CUE_MEMORY } from './cues';
import { launchCues, NO_LAUNCH_TIME } from './launch-cues';

export type MissionAudioOutput = Pick<
  AudioDirector,
  'playTrack' | 'playSting' | 'playCue' | 'setLoops' | 'setLowPass' | 'setSuspended'
>;

export interface MissionAudio {
  start(): void;
  update(state: MissionState, events: readonly GameEvent[]): void;
  setPaused(paused: boolean): void;
  stop(): void;
}

/** The Warlord's own track replaces the level's when it arrives (spec 18.11). */
const WARLORD_TRACK: TrackId = 'warlord';

/** Connects one mission to the director. A restart shows as the clock going back. */
export function createMissionAudio(output: MissionAudioOutput, track: TrackId): MissionAudio {
  let memory = NEW_CUE_MEMORY;
  let lastTime = 0;
  let lastLaunchTime = NO_LAUNCH_TIME;

  return {
    start() {
      output.playTrack(track);
    },
    update(state, events) {
      if (state.time < lastTime) {
        memory = NEW_CUE_MEMORY;
        output.playTrack(track);
      }
      lastTime = state.time;
      if (events.some((event) => event.type === 'BossArrived')) output.playTrack(WARLORD_TRACK);

      if (state.phase === 'DEPARTURE') {
        const departure = state.constants.DEPARTURE_TIME;
        for (const cue of launchCues(state.phaseTime, departure, lastLaunchTime)) {
          output.playCue(cue);
        }
        lastLaunchTime = state.phaseTime;
      } else {
        lastLaunchTime = NO_LAUNCH_TIME;
      }

      const frame = cuesFor(events, state, memory);
      memory = frame.memory;
      for (const cue of frame.cues) output.playCue(cue);
      output.setLoops(frame.loops);
      output.setLowPass(frame.underwater);
      if (frame.sting) output.playSting(frame.sting);
    },
    setPaused(paused) {
      output.setSuspended('pause', paused);
    },
    stop() {
      output.setSuspended('pause', false);
      output.setLoops({});
      output.setLowPass(false);
    },
  };
}

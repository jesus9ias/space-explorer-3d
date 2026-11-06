import {
  OUTRO_APPROACH_SHOT,
  OUTRO_ENTRY_MS,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  OUTRO_PAUSE_MS,
  OUTRO_REPLAY_APPROACH_MS,
  type CinematicShot,
} from '../content/cinematics';
import type { OutroView } from '../intro/outro-view';

export type OutroAction = { type: 'advance' } | { type: 'skip' };

/** After the congratulations screen it starts with the pause, and a replay with the approach. */
export function initialOutro(replay: boolean): OutroView {
  return { phase: replay ? 'approach' : 'pause', line: 0, exiting: false };
}

/** The controller of the ending (spec 8.1). */
export function outroReducer(state: OutroView, action: OutroAction): OutroView {
  if (state.exiting) return state;
  if (action.type === 'skip') return { ...state, exiting: true };
  switch (state.phase) {
    case 'approach':
      return { ...state, phase: 'pause' };
    case 'pause':
      return { ...state, phase: 'message', line: 0 };
    case 'message':
      return state.line >= OUTRO_LINES.length - 1
        ? { ...state, phase: 'entry' }
        : { ...state, line: state.line + 1 };
    case 'entry':
      return { ...state, exiting: true };
  }
}

export function outroShot(view: OutroView): CinematicShot {
  switch (view.phase) {
    case 'approach':
      return OUTRO_APPROACH_SHOT;
    case 'pause':
      return OUTRO_LINES[0]!.shot;
    case 'message':
      return OUTRO_LINES[view.line]!.shot;
    case 'entry':
      return OUTRO_ENTRY_SHOT;
  }
}

/** How long this step of the ending lasts. */
export function outroStepMs(view: OutroView): number {
  switch (view.phase) {
    case 'approach':
      return OUTRO_REPLAY_APPROACH_MS;
    case 'pause':
      return OUTRO_PAUSE_MS;
    case 'message':
      return OUTRO_LINES[view.line]!.durationMs;
    case 'entry':
      return OUTRO_ENTRY_MS;
  }
}

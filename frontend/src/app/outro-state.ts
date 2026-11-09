import {
  OUTRO_CREDITS_MS,
  OUTRO_ENTRY_MS,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  OUTRO_MONTAGE,
  OUTRO_MUSIC_FROM_LINE,
  OUTRO_PAUSE_MS,
  type CinematicShot,
} from '../content/cinematics';
import type { TrackId } from '../content/types';
import type { OutroView } from '../intro/outro-view';

export type OutroAction = { type: 'advance' } | { type: 'skip' };

/**
 * Where the overlay of the ending starts: a replay from the first shot, the montage after the
 * congratulations move on by themselves, or the credits after Back to missions (spec 8.1).
 */
export type OutroStart = 'replay' | 'montage' | 'credits';

export function initialOutro(start: OutroStart): OutroView {
  switch (start) {
    case 'replay':
      return { phase: 'montage', line: 0, exiting: false };
    case 'montage':
      return { phase: 'montage', line: 1, exiting: false };
    case 'credits':
      return { phase: 'credits', line: 0, exiting: false };
  }
}

/** The controller of the ending (spec 8.1). */
export function outroReducer(state: OutroView, action: OutroAction): OutroView {
  if (state.exiting) return state;
  if (action.type === 'skip') return { ...state, exiting: true };
  switch (state.phase) {
    case 'montage':
      return state.line >= OUTRO_MONTAGE.length - 1
        ? { ...state, phase: 'credits', line: 0 }
        : { ...state, line: state.line + 1 };
    case 'credits':
      return { ...state, phase: 'pause' };
    case 'pause':
      return { ...state, phase: 'message', line: 0 };
    case 'message':
      return state.line >= OUTRO_LINES.length - 1
        ? { ...state, phase: 'entry', line: 0 }
        : { ...state, line: state.line + 1 };
    case 'entry':
      return { ...state, exiting: true };
  }
}

/** The 3D shot of this step, or none when it is black. */
export function outroShot(view: OutroView): CinematicShot | null {
  switch (view.phase) {
    case 'montage':
      return OUTRO_MONTAGE[view.line]!.shot;
    case 'credits':
    case 'pause':
      return null;
    case 'message':
      return OUTRO_LINES[view.line]!.shot;
    case 'entry':
      return OUTRO_ENTRY_SHOT;
  }
}

/** How long this step of the ending lasts. */
export function outroStepMs(view: OutroView): number {
  switch (view.phase) {
    case 'montage':
      return OUTRO_MONTAGE[view.line]!.durationMs;
    case 'credits':
      return OUTRO_CREDITS_MS;
    case 'pause':
      return OUTRO_PAUSE_MS;
    case 'message':
      return OUTRO_LINES[view.line]!.durationMs;
    case 'entry':
      return OUTRO_ENTRY_MS;
  }
}

/** The farewell closes the story, silence breaks it, and the new mission takes over. */
export function outroTrack(view: OutroView): TrackId | null {
  switch (view.phase) {
    case 'montage':
    case 'credits':
      return 'farewell';
    case 'pause':
      return null;
    case 'message':
      return view.line < OUTRO_MUSIC_FROM_LINE ? null : 'outro';
    case 'entry':
      return 'outro';
  }
}

/** The first time, nothing skips the surprise. A replay can be left at any moment. */
export function outroSkippable(view: OutroView, replay: boolean): boolean {
  return replay || view.phase === 'message' || view.phase === 'entry';
}

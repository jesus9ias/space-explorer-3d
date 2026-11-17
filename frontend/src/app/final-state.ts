import {
  FINAL_CARD_MS,
  FINAL_CODA,
  FINAL_CREDITS_MS,
  FINAL_CREDITS_SHOT,
  FINAL_STORY,
  type CinematicShot,
  type FinalStep,
} from '../content/cinematics';
import type { TrackId } from '../content/types';
import type { FinalView } from '../intro/final-view';

export type FinalAction = { type: 'advance' } | { type: 'skip' };

export function initialFinal(): FinalView {
  return { phase: 'story', step: 0, exiting: false };
}

/** The controller of the final ending (spec 8.2). Skip is there from the start. */
export function finalReducer(state: FinalView, action: FinalAction): FinalView {
  if (state.exiting) return state;
  if (action.type === 'skip') return { ...state, exiting: true };
  switch (state.phase) {
    case 'story':
      return state.step >= FINAL_STORY.length - 1
        ? { ...state, phase: 'credits', step: 0 }
        : { ...state, step: state.step + 1 };
    case 'credits':
      return { ...state, phase: 'coda', step: 0 };
    case 'coda':
      return state.step >= FINAL_CODA.length - 1
        ? { ...state, phase: 'card', step: 0 }
        : { ...state, step: state.step + 1 };
    case 'card':
      return { ...state, exiting: true };
  }
}

function stepOf(view: FinalView): FinalStep | null {
  switch (view.phase) {
    case 'story':
      return FINAL_STORY[view.step]!;
    case 'coda':
      return FINAL_CODA[view.step]!;
    default:
      return null;
  }
}

/** The 3D shot of this step, or none when it is black. */
export function finalShot(view: FinalView): CinematicShot | null {
  if (view.phase === 'credits') return FINAL_CREDITS_SHOT;
  return stepOf(view)?.shot ?? null;
}

/** How long this step lasts. */
export function finalStepMs(view: FinalView): number {
  if (view.phase === 'credits') return FINAL_CREDITS_MS;
  if (view.phase === 'card') return FINAL_CARD_MS;
  return stepOf(view)!.durationMs;
}

/** The number of the line that this step types out, if any. */
export function finalLine(view: FinalView): number | null {
  return stepOf(view)?.line ?? null;
}

/** `homecoming` carries the story and the credits. */
export function finalTrack(view: FinalView): TrackId | null {
  return view.phase === 'story' || view.phase === 'credits' ? 'homecoming' : null;
}

/** The coda plays the intro's own music, so that the game ends on what it began with. */
export function finalIntroMusic(view: FinalView): boolean {
  return view.phase === 'coda' || view.phase === 'card';
}

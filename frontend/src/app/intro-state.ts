import { INTRO_PARAGRAPH_COUNT } from '../content/intro';
import type { IntroView } from '../intro/intro-view';

export const INITIAL_INTRO: IntroView = {
  started: false,
  paragraph: 0,
  exiting: false,
  muted: false,
};

export type IntroAction =
  { type: 'begin' } | { type: 'advance' } | { type: 'skip' } | { type: 'toggleMute' };

/** The controller of the story. An action that does not apply changes nothing. */
export function introReducer(state: IntroView, action: IntroAction): IntroView {
  switch (action.type) {
    case 'begin':
      return state.started || state.exiting ? state : { ...state, started: true };
    case 'advance':
      if (!state.started || state.exiting) return state;
      return state.paragraph >= INTRO_PARAGRAPH_COUNT - 1
        ? { ...state, exiting: true }
        : { ...state, paragraph: state.paragraph + 1 };
    case 'skip':
      return { ...state, exiting: true };
    case 'toggleMute':
      return { ...state, muted: !state.muted };
  }
}

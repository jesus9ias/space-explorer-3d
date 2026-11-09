import { useEffect, useReducer, useState } from 'react';
import { INTRO_PARAGRAPH_SHOTS, INTRO_TITLE_SHOT } from '../../content/cinematics';
import {
  INTRO_AUDIO_SRC,
  INTRO_EXIT_DURATION_MS,
  INTRO_PARAGRAPH_DURATION_MS,
} from '../../content/intro';
import { IntroOverlay } from '../../intro/IntroOverlay';
import type { CinematicOptions } from '../../render/cinematics/cinematic-player';
import { createIntroAudio } from '../intro-audio';
import { INITIAL_INTRO, introReducer } from '../intro-state';
import { CinematicBackdrop, prefersReducedMotion, useCinematicPlayer } from './cinematic';

interface IntroContainerProps {
  /** How to draw the story in 3D. With none, it stays over its drawn scenes (D-47). */
  cinematics?: CinematicOptions | null;
  /** The player started the story, which is what marks it as seen. */
  onBegin(): void;
  /** The exit has finished. Must keep its identity while the intro is open. */
  onClose(): void;
  /** The player has turned the music off in Settings. */
  silent?: boolean;
}

/** Runs the clock and the music of the story. It is mounted only while the intro is open. */
export function IntroContainer({
  cinematics = null,
  onBegin,
  onClose,
  silent = false,
}: IntroContainerProps) {
  const [view, dispatch] = useReducer(introReducer, INITIAL_INTRO);
  const [audio] = useState(() => createIntroAudio(() => new Audio(INTRO_AUDIO_SRC)));
  const { started, paragraph, exiting } = view;
  // Reduced motion keeps the drawn scenes, which have their own still pictures (spec 8).
  const cinematic = useCinematicPlayer(
    'intro',
    cinematics && !prefersReducedMotion() ? cinematics : null,
  );
  const shot = started ? INTRO_PARAGRAPH_SHOTS[paragraph]! : INTRO_TITLE_SHOT;

  useEffect(() => {
    if (!started || exiting) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'advance' }), INTRO_PARAGRAPH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [started, paragraph, exiting]);

  useEffect(() => {
    if (!exiting) return undefined;
    audio.fadeOut(INTRO_EXIT_DURATION_MS);
    const timer = setTimeout(onClose, INTRO_EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [exiting, audio, onClose]);

  useEffect(() => () => audio.stop(), [audio]);

  return (
    <IntroOverlay
      view={view}
      backdrop={<CinematicBackdrop cinematic={cinematic} shot={shot} />}
      onBegin={() => {
        onBegin();
        audio.setMuted(view.muted || silent);
        audio.play();
        dispatch({ type: 'begin' });
      }}
      onSkip={() => dispatch({ type: 'skip' })}
      onToggleMute={() => {
        audio.setMuted(!view.muted || silent);
        dispatch({ type: 'toggleMute' });
      }}
    />
  );
}

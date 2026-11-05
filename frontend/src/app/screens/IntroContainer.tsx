import { useEffect, useReducer, useState } from 'react';
import {
  INTRO_AUDIO_SRC,
  INTRO_EXIT_DURATION_MS,
  INTRO_PARAGRAPH_DURATION_MS,
} from '../../content/intro';
import { IntroOverlay } from '../../intro/IntroOverlay';
import { createIntroAudio } from '../intro-audio';
import { INITIAL_INTRO, introReducer } from '../intro-state';

interface IntroContainerProps {
  /** The player started the story, which is what marks it as seen. */
  onBegin(): void;
  /** The exit has finished. Must keep its identity while the intro is open. */
  onClose(): void;
  /** The player has turned the music off in Settings. */
  silent?: boolean;
}

/** Runs the clock and the music of the story. It is mounted only while the intro is open. */
export function IntroContainer({ onBegin, onClose, silent = false }: IntroContainerProps) {
  const [view, dispatch] = useReducer(introReducer, INITIAL_INTRO);
  const [audio] = useState(() => createIntroAudio(() => new Audio(INTRO_AUDIO_SRC)));
  const { started, paragraph, exiting } = view;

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

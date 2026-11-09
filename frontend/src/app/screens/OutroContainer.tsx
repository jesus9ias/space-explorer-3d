import { useEffect, useReducer, useState } from 'react';
import { OUTRO_EXIT_DURATION_MS } from '../../content/cinematics';
import type { CreditEntry } from '../../content/credits';
import { OutroOverlay } from '../../intro/OutroOverlay';
import type { AudioDirector } from '../audio/audio-director';
import {
  initialOutro,
  outroReducer,
  outroShot,
  outroSkippable,
  outroStepMs,
  outroTrack,
  type OutroStart,
} from '../outro-state';
import { CinematicBackdrop, type CinematicState } from './cinematic';

const TYPING_TICK_MS = 40;
/** Long enough to show any line whole, when reduced motion leaves out the typing. */
const WHOLE_LINE_MS = 1e9;

interface OutroContainerProps {
  start: OutroStart;
  cinematic: CinematicState;
  credits: readonly CreditEntry[];
  reducedMotion: boolean;
  audio?: AudioDirector | undefined;
  /** The exit has finished. Must keep its identity while the ending is open. */
  onClose(): void;
}

/** Runs the clock, the music and the cues of the ending (spec 8.1). */
export function OutroContainer({
  start,
  cinematic,
  credits,
  reducedMotion,
  audio,
  onClose,
}: OutroContainerProps) {
  const [view, dispatch] = useReducer(outroReducer, start, initialOutro);
  const [typing, setTyping] = useState({ line: 0, ms: 0 });
  const { phase, line, exiting } = view;
  const replay = start === 'replay';
  const skippable = outroSkippable(view, replay);

  useEffect(() => {
    if (exiting) return undefined;
    const timer = setTimeout(
      () => dispatch({ type: 'advance' }),
      outroStepMs({ phase, line, exiting }),
    );
    return () => clearTimeout(timer);
  }, [phase, line, exiting]);

  useEffect(() => {
    if (!exiting) return undefined;
    const timer = setTimeout(onClose, OUTRO_EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [exiting, onClose]);

  useEffect(() => {
    if (phase !== 'message' || exiting || reducedMotion) return undefined;
    const begin = Date.now();
    const ticker = setInterval(() => setTyping({ line, ms: Date.now() - begin }), TYPING_TICK_MS);
    return () => clearInterval(ticker);
  }, [phase, line, exiting, reducedMotion]);

  // RootScreen leaves the music to the ending while it is open, and takes it back after.
  const track = outroTrack({ phase, line, exiting: false });
  useEffect(() => {
    audio?.playTrack(track);
  }, [audio, track]);

  const opening = phase === 'message' && line === 0;
  useEffect(() => {
    if (opening) audio?.playCue({ id: 'transmission', rate: 1 });
  }, [audio, opening]);

  const entering = phase === 'entry' && !exiting;
  useEffect(() => {
    if (entering) audio?.playCue({ id: 'wormhole', rate: 1 });
  }, [audio, entering]);

  const typedMs = typing.line === line ? typing.ms : 0;
  const shot = outroShot(view);

  return (
    <OutroOverlay
      view={view}
      elapsedMs={reducedMotion ? WHOLE_LINE_MS : typedMs}
      // Every shot of the ending comes out of black by itself, so the canvas never fades in.
      backdrop={shot && <CinematicBackdrop cinematic={cinematic} shot={shot} seamless />}
      credits={credits}
      skippable={skippable}
      onSkip={() => dispatch({ type: 'skip' })}
    />
  );
}

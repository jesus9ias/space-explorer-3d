import { useEffect, useReducer, useState } from 'react';
import { OUTRO_EXIT_DURATION_MS } from '../../content/cinematics';
import { OutroOverlay } from '../../intro/OutroOverlay';
import type { CinematicPlayer } from '../../render/cinematics/cinematic-player';
import type { AudioDirector } from '../audio/audio-director';
import { initialOutro, outroReducer, outroShot, outroStepMs } from '../outro-state';
import { CinematicCanvas } from './cinematic';

const TYPING_TICK_MS = 40;
/** Long enough to show any line whole, when reduced motion leaves out the typing. */
const WHOLE_LINE_MS = 1e9;

interface OutroContainerProps {
  /** Opened from the selector, so it starts with the approach. */
  replay: boolean;
  player: CinematicPlayer | null;
  reducedMotion: boolean;
  audio?: AudioDirector | undefined;
  /** The exit has finished. Must keep its identity while the ending is open. */
  onClose(): void;
}

/** Runs the clock and the cues of the ending (spec 8.1). */
export function OutroContainer({
  replay,
  player,
  reducedMotion,
  audio,
  onClose,
}: OutroContainerProps) {
  const [view, dispatch] = useReducer(outroReducer, replay, initialOutro);
  const [typing, setTyping] = useState({ line: 0, ms: 0 });
  const { phase, line, exiting } = view;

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
    const start = Date.now();
    const ticker = setInterval(() => setTyping({ line, ms: Date.now() - start }), TYPING_TICK_MS);
    return () => clearInterval(ticker);
  }, [phase, line, exiting, reducedMotion]);

  const opening = phase === 'message' && line === 0;
  useEffect(() => {
    if (opening) audio?.playCue({ id: 'transmission', rate: 1 });
  }, [audio, opening]);

  const entering = phase === 'entry' && !exiting;
  useEffect(() => {
    if (entering) audio?.playCue({ id: 'wormhole', rate: 1 });
  }, [audio, entering]);

  const typedMs = typing.line === line ? typing.ms : 0;

  return (
    <OutroOverlay
      view={view}
      elapsedMs={reducedMotion ? WHOLE_LINE_MS : typedMs}
      backdrop={player && <CinematicCanvas player={player} shot={outroShot(view)} />}
      onSkip={() => dispatch({ type: 'skip' })}
    />
  );
}

import { useEffect, useReducer, useState } from 'react';
import {
  FIREWORK_EVERY_MS,
  FIREWORK_SHOTS,
  OUTRO_EXIT_DURATION_MS,
} from '../../content/cinematics';
import type { CreditEntry } from '../../content/credits';
import { INTRO_AUDIO_SRC } from '../../content/intro';
import { FinalOverlay } from '../../intro/FinalOverlay';
import type { AudioDirector } from '../audio/audio-director';
import {
  finalIntroMusic,
  finalLine,
  finalReducer,
  finalShot,
  finalStepMs,
  finalTrack,
  initialFinal,
} from '../final-state';
import { createIntroAudio } from '../intro-audio';
import { CinematicBackdrop, type CinematicState } from './cinematic';

const TYPING_TICK_MS = 40;
/** Long enough to show any line whole, when reduced motion leaves out the typing. */
const WHOLE_LINE_MS = 1e9;
/** The line of the story that opens with the radio, and the step of the wormhole home. */
const RADIO_STEP = 0;
const WORMHOLE_STEP = 3;

interface FinalContainerProps {
  cinematic: CinematicState;
  credits: readonly CreditEntry[];
  reducedMotion: boolean;
  /** With music at 0, the coda's own music stays muted too. */
  silent: boolean;
  audio?: AudioDirector | undefined;
  /** The exit has finished. Must keep its identity while the ending is open. */
  onClose(): void;
}

/** Runs the clock, the music and the cues of the final ending (spec 8.2). */
export function FinalContainer({
  cinematic,
  credits,
  reducedMotion,
  silent,
  audio,
  onClose,
}: FinalContainerProps) {
  const [view, dispatch] = useReducer(finalReducer, undefined, initialFinal);
  const [typing, setTyping] = useState({ key: '', ms: 0 });
  const [introMusic] = useState(() => createIntroAudio(() => new Audio(INTRO_AUDIO_SRC)));
  const { phase, step, exiting } = view;
  const key = `${phase}-${step}`;
  // The clock waits for the 3D picture, so that the first shot is not lost to the load.
  const ready = !cinematic.pending;

  useEffect(() => {
    if (exiting || !ready) return undefined;
    const timer = setTimeout(
      () => dispatch({ type: 'advance' }),
      finalStepMs({ phase, step, exiting }),
    );
    return () => clearTimeout(timer);
  }, [phase, step, exiting, ready]);

  useEffect(() => {
    if (!exiting) return undefined;
    introMusic.fadeOut(OUTRO_EXIT_DURATION_MS);
    const timer = setTimeout(onClose, OUTRO_EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [exiting, onClose, introMusic]);

  const line = finalLine(view);
  const typed = line !== null && !exiting && !reducedMotion && ready;
  useEffect(() => {
    if (!typed) return undefined;
    const begin = Date.now();
    const ticker = setInterval(() => setTyping({ key, ms: Date.now() - begin }), TYPING_TICK_MS);
    return () => clearInterval(ticker);
  }, [typed, key]);

  // RootScreen leaves the music to the final ending while it is open, and takes it back after.
  const track = finalTrack({ phase, step, exiting: false });
  useEffect(() => {
    audio?.playTrack(track);
  }, [audio, track]);

  const coda = finalIntroMusic({ phase, step, exiting: false });
  useEffect(() => {
    if (coda) introMusic.play();
  }, [coda, introMusic]);
  useEffect(() => {
    introMusic.setMuted(silent);
  }, [silent, introMusic]);
  useEffect(() => () => introMusic.stop(), [introMusic]);

  const radio = ready && phase === 'story' && step === RADIO_STEP;
  useEffect(() => {
    if (radio) audio?.playCue({ id: 'transmission', rate: 1 });
  }, [audio, radio]);

  const wormhole = ready && phase === 'story' && step === WORMHOLE_STEP && !exiting;
  useEffect(() => {
    if (wormhole) audio?.playCue({ id: 'wormhole', rate: 1 });
  }, [audio, wormhole]);

  const shot = finalShot(view);
  const fireworks = ready && !exiting && shot !== null && FIREWORK_SHOTS.includes(shot);
  useEffect(() => {
    if (!fireworks) return undefined;
    const burst = () => audio?.playCue({ id: 'firework', rate: 0.9 + Math.random() * 0.2 });
    burst();
    const timer = setInterval(burst, FIREWORK_EVERY_MS);
    return () => clearInterval(timer);
  }, [audio, fireworks, shot]);

  const typedMs = typing.key === key ? typing.ms : 0;

  return (
    <FinalOverlay
      view={view}
      line={line}
      elapsedMs={reducedMotion ? WHOLE_LINE_MS : typedMs}
      // Every shot comes out of black by itself, so the canvas never fades in.
      backdrop={shot && <CinematicBackdrop cinematic={cinematic} shot={shot} seamless />}
      black={shot === null}
      credits={credits}
      onSkip={() => dispatch({ type: 'skip' })}
    />
  );
}

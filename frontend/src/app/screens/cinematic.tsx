import { useEffect, useRef, useState } from 'react';
import {
  CINEMATIC_LOADING_PHRASE_MS,
  SHOTS,
  STILL_PROGRESS,
  type CinematicKind,
  type CinematicShot,
} from '../../content/cinematics';
import { CinematicLoading } from '../../intro/CinematicLoading';
import type { CinematicOptions, CinematicPlayer } from '../../render/cinematics/cinematic-player';
import { cinematicLoadProgress, loadingPhrase } from '../cinematic-loading';

const MS_PER_SECOND = 1000;
/** A long pause, such as a hidden tab, must not spin the models on the first picture back. */
const MAX_STEP_SECONDS = 0.1;

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface CinematicState {
  player: CinematicPlayer | null;
  /** It is still being built, so nothing should show yet (D-49). */
  pending: boolean;
  /** What the loading bar over the dark picture shows while it is pending (D-68). */
  loading?: CinematicLoad;
}

export interface CinematicLoad {
  kind: CinematicKind;
  /** From 0 to 1. */
  progress: number;
}

/**
 * Builds the player of a cinematic while it is wanted. If it cannot be built, the player stays
 * null and the story goes on over its drawn scenes (spec 8).
 */
export function useCinematicPlayer(
  kind: CinematicKind,
  options: CinematicOptions | null,
): CinematicState {
  const [player, setPlayer] = useState<CinematicPlayer | null>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const wanted = options !== null;
  const reducedFlash = options?.reducedFlash ?? false;
  const maxPixelRatio = options?.maxPixelRatio ?? 1;
  const planetDetail = options?.planetDetail ?? 0;

  useEffect(() => {
    if (!wanted) return undefined;
    let cancelled = false;
    let built: CinematicPlayer | null = null;
    // Three.js stays out of the initial bundle (spec 10.1).
    void import('../../render/cinematics/cinematic-player')
      .then(({ createCinematicPlayer }) =>
        createCinematicPlayer(
          kind,
          { reducedFlash, maxPixelRatio, planetDetail },
          (sets, waited) => {
            if (!cancelled) setProgress(cinematicLoadProgress(true, sets, waited));
          },
        ),
      )
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        built = created;
        setPlayer(created);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      built?.dispose();
      setPlayer(null);
      setProgress(0);
    };
  }, [kind, wanted, reducedFlash, maxPixelRatio, planetDetail]);

  return { player, pending: wanted && !player && !failed, loading: { kind, progress } };
}

interface CinematicBackdropProps {
  cinematic: CinematicState;
  shot: CinematicShot;
  /** It continues the picture of the last screen, so it does not fade in. */
  seamless?: boolean;
}

/** The picture behind the story: the shot, or a dark cover while it is being built. */
export function CinematicBackdrop({ cinematic, shot, seamless = false }: CinematicBackdropProps) {
  if (cinematic.player) {
    return <CinematicCanvas player={cinematic.player} shot={shot} seamless={seamless} />;
  }
  if (!cinematic.pending) return null;
  return (
    <>
      <div className="cinematic" aria-hidden="true" />
      {cinematic.loading && <CinematicLoadingBar load={cinematic.loading} />}
    </>
  );
}

/** Changes the phrase of the loading bar on its own clock while the cinematic loads (D-68). */
function CinematicLoadingBar({ load }: { load: CinematicLoad }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setStep((current) => current + 1), CINEMATIC_LOADING_PHRASE_MS);
    return () => clearInterval(timer);
  }, []);

  return <CinematicLoading phrase={loadingPhrase(load.kind, step)} progress={load.progress} />;
}

interface CinematicCanvasProps {
  player: CinematicPlayer;
  shot: CinematicShot;
  seamless?: boolean;
}

/** Runs the clock of a shot and draws it. Under reduced motion, it draws one still picture. */
export function CinematicCanvas({ player, shot, seamless = false }: CinematicCanvasProps) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    element.appendChild(player.canvas);
    const observer = new ResizeObserver(() => {
      player.resize(element.clientWidth, element.clientHeight);
    });
    player.resize(element.clientWidth, element.clientHeight);
    observer.observe(element);
    return () => {
      observer.disconnect();
      player.canvas.remove();
    };
  }, [player]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      const still = () => player.draw(shot, SHOTS[shot].durationMs * STILL_PROGRESS, 0);
      still();
      window.addEventListener('resize', still);
      return () => window.removeEventListener('resize', still);
    }
    const start = performance.now();
    let last = start;
    let frame = requestAnimationFrame(function draw(now) {
      const seconds = Math.min(MAX_STEP_SECONDS, (now - last) / MS_PER_SECOND);
      last = now;
      player.draw(shot, now - start, seconds);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [player, shot]);

  return (
    <div
      ref={host}
      className={seamless ? 'cinematic cinematic--seamless' : 'cinematic'}
      data-testid="cinematic"
      data-shot={shot}
      aria-hidden="true"
    />
  );
}

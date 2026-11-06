import { useEffect, useRef, useState } from 'react';
import {
  SHOTS,
  STILL_PROGRESS,
  type CinematicKind,
  type CinematicShot,
} from '../../content/cinematics';
import type { CinematicOptions, CinematicPlayer } from '../../render/cinematics/cinematic-player';

const MS_PER_SECOND = 1000;
/** A long pause, such as a hidden tab, must not spin the models on the first picture back. */
const MAX_STEP_SECONDS = 0.1;

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface CinematicState {
  player: CinematicPlayer | null;
  /** It is still being built, so nothing should show yet (D-49). */
  pending: boolean;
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
        createCinematicPlayer(kind, { reducedFlash, maxPixelRatio, planetDetail }),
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
    };
  }, [kind, wanted, reducedFlash, maxPixelRatio, planetDetail]);

  return { player, pending: wanted && !player && !failed };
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
  return cinematic.pending ? <div className="cinematic" aria-hidden="true" /> : null;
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

import { CINEMATIC_LOADING_PHRASES, type CinematicKind } from '../content/cinematics';

/**
 * How full the loading bar of a cinematic is: one step for its 3D code, and one for each set it
 * waits for (spec 8, D-68). The intro goes on building sets it does not wait for.
 */
export function cinematicLoadProgress(imported: boolean, built: number, waited: number): number {
  if (!imported) return 0;
  return Math.min(1, (1 + built) / (1 + waited));
}

/** The phrase of the loading bar after this many changes, starting over at the end. */
export function loadingPhrase(kind: CinematicKind, step: number): string {
  const phrases = CINEMATIC_LOADING_PHRASES[kind];
  return phrases[step % phrases.length]!;
}

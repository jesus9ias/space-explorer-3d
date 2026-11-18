// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CINEMATIC_LOADING_PHRASES, type CinematicKind } from '../../content/cinematics';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { cinematicLoadProgress, loadingPhrase } from '../cinematic-loading';

const KINDS: readonly CinematicKind[] = ['intro', 'outro', 'final'];

describe('T-CINEMA: the loading bar over the dark picture (D-68)', () => {
  it('is empty until the 3D code has loaded', () => {
    expect(cinematicLoadProgress(false, 0, 1)).toBe(0);
    expect(cinematicLoadProgress(false, 0, 7)).toBe(0);
  });

  it('counts the 3D code as one step and each awaited set as one more', () => {
    // The intro waits only for the set of its title.
    expect(cinematicLoadProgress(true, 0, 1)).toBe(0.5);
    expect(cinematicLoadProgress(true, 1, 1)).toBe(1);
    // An ending waits for every set.
    expect(cinematicLoadProgress(true, 0, 7)).toBe(1 / 8);
    expect(cinematicLoadProgress(true, 3, 7)).toBe(4 / 8);
    expect(cinematicLoadProgress(true, 7, 7)).toBe(1);
  });

  it('never runs past full, even when the intro builds sets it does not wait for', () => {
    expect(cinematicLoadProgress(true, 4, 1)).toBe(1);
  });

  it('goes through the phrases of each cinematic in order, and starts over', () => {
    for (const kind of KINDS) {
      const phrases = CINEMATIC_LOADING_PHRASES[kind];
      expect(phrases.length).toBeGreaterThanOrEqual(3);
      phrases.forEach((phrase, step) => expect(loadingPhrase(kind, step)).toBe(phrase));
      expect(loadingPhrase(kind, phrases.length)).toBe(phrases[0]);
    }
  });

  it('has every phrase in both languages', () => {
    const phrases = new Set(KINDS.flatMap((kind) => CINEMATIC_LOADING_PHRASES[kind]));
    const english: Record<string, string> = en.cinematic.loading;
    const spanish: Record<string, string> = es.cinematic.loading;
    for (const phrase of phrases) {
      expect(english[phrase], phrase).toMatch(/…$/);
      expect(spanish[phrase], phrase).toMatch(/…$/);
    }
  });
});

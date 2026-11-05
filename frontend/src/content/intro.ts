/** The timing and timeline of the story intro (spec 8). */

export const INTRO_PARAGRAPH_COUNT = 6;
export const INTRO_PARAGRAPH_DURATION_MS = 9000;
/** Must cover the two-stage exit of `.intro[data-exiting]` in the styles. */
export const INTRO_EXIT_DURATION_MS = 1200;
/** Must match `--intro-scene-fade` in the styles. */
export const INTRO_SCENE_FADE_MS = 900;
export const INTRO_STAR_COUNT = 60;
export const INTRO_AUDIO_SRC = '/audio/intro.mp3';
export const INTRO_AUDIO_VOLUME = 0.5;

export type IntroSceneKey = 'space' | 'city' | 'departure' | 'approach';

/**
 * The active scene is the last whose startParagraph, a 0-based index, is at or below the
 * current paragraph. The first has none, because it belongs to the start screen.
 */
export const INTRO_SCENES: readonly { key: IntroSceneKey; startParagraph: number | null }[] = [
  { key: 'space', startParagraph: null },
  { key: 'city', startParagraph: 0 },
  { key: 'departure', startParagraph: 2 },
  { key: 'approach', startParagraph: 4 },
];

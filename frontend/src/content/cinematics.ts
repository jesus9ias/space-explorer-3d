import type { LevelConfig, MineralKind } from './types';

/** The shots of the intro and the ending (spec 8 and 8.1). */

export type CinematicKind = 'intro' | 'outro';

export type CinematicShot =
  | 'intro-title'
  | 'intro-city'
  | 'intro-blackout'
  | 'intro-departure'
  | 'intro-sleep'
  | 'intro-mineral'
  | 'intro-arrival'
  | 'outro-approach'
  | 'outro-wait'
  | 'outro-wormhole'
  | 'outro-beyond'
  | 'outro-dock'
  | 'outro-turn'
  | 'outro-entry';

export interface ShotTiming {
  durationMs: number;
  /** Whether it ends in black. One that does not holds its last picture for as long as needed. */
  fadeOut: boolean;
  /** False when it continues the last picture, so it does not come out of black. */
  fadeIn?: boolean;
}

export const CINEMATIC_FADE_MS = 700;
/** Under reduced motion each shot is one picture, taken this far along it (spec 8.1). */
export const STILL_PROGRESS = 0.6;

export const OUTRO_ENTRY_MS = 11000;
/** Must cover the two-stage exit of `.intro[data-exiting]` in the styles. */
export const OUTRO_EXIT_DURATION_MS = 1200;
/** How long the congratulations stay before moving on by themselves (spec 8.1). */
export const OUTRO_CONGRATULATIONS_MS = 15000;
export const OUTRO_REPLAY_APPROACH_MS = OUTRO_CONGRATULATIONS_MS;
/** The silence between the apparent end and the interruption. */
export const OUTRO_PAUSE_MS = 2000;
const OUTRO_WAIT_LINE_MS = 4500;
export const OUTRO_TYPE_MS_PER_CHARACTER = 32;
/** How long the lander takes to arrive and the door to open, behind the congratulations. */
const OUTRO_APPROACH_MS = 16000;

/** The same as `INTRO_PARAGRAPH_DURATION_MS`, which a test checks: this layer's lint rules keep `./intro` out. */
const PARAGRAPH_MS = 9000;
const paragraph: ShotTiming = { durationMs: PARAGRAPH_MS, fadeOut: true };

export const SHOTS: Record<CinematicShot, ShotTiming> = {
  'intro-title': { durationMs: 60000, fadeOut: false },
  'intro-city': paragraph,
  'intro-blackout': paragraph,
  'intro-departure': paragraph,
  'intro-sleep': paragraph,
  'intro-mineral': paragraph,
  'intro-arrival': { ...paragraph, fadeOut: false },
  'outro-approach': { durationMs: OUTRO_APPROACH_MS, fadeOut: false },
  'outro-wait': { durationMs: OUTRO_PAUSE_MS + OUTRO_WAIT_LINE_MS, fadeOut: true, fadeIn: false },
  'outro-wormhole': { durationMs: 11000, fadeOut: true },
  'outro-beyond': { durationMs: 11000, fadeOut: true },
  'outro-dock': { durationMs: 11000, fadeOut: true },
  'outro-turn': { durationMs: 7000, fadeOut: false },
  'outro-entry': { durationMs: OUTRO_ENTRY_MS, fadeOut: true },
};

export const INTRO_TITLE_SHOT: CinematicShot = 'intro-title';

/** The shot of each paragraph of the story. */
export const INTRO_PARAGRAPH_SHOTS: readonly CinematicShot[] = [
  'intro-city',
  'intro-blackout',
  'intro-departure',
  'intro-sleep',
  'intro-mineral',
  'intro-arrival',
];

export const OUTRO_APPROACH_SHOT: CinematicShot = 'outro-approach';
export const OUTRO_ENTRY_SHOT: CinematicShot = 'outro-entry';

/** The lines of the transmission, whose text is `outro.line1` and so on in i18n. */
export const OUTRO_LINES: readonly { shot: CinematicShot; durationMs: number }[] = [
  { shot: 'outro-wait', durationMs: OUTRO_WAIT_LINE_MS },
  ...(['outro-wormhole', 'outro-beyond', 'outro-dock', 'outro-turn'] as const).map((shot) => ({
    shot,
    durationMs: SHOTS[shot].durationMs,
  })),
];

/** The worlds of the cinematics, drawn by the game's planet generator from these changes. */
export interface WorldLook {
  /** The level whose terrain it starts from. */
  baseLevelId: number;
  seed: number;
  seaLevel: number;
  palette: LevelConfig['palette'];
  atmosphere: string;
}

export const EARTH_LOOK: WorldLook = {
  baseLevelId: 1,
  seed: 3,
  seaLevel: 0.08,
  palette: ['#07204f', '#1a5fb0', '#d9c98a', '#3a8a3c', '#7a6a55', '#ffffff'],
  atmosphere: '#7fb4ff',
};

/** The unknown world beyond the wormhole. It is no planet of the campaign yet. */
export const BEYOND_LOOK: WorldLook = {
  baseLevelId: 8,
  seed: 77,
  seaLevel: 0.02,
  palette: ['#1a0a38', '#4a1f80', '#b04ac0', '#e07a9a', '#3a2a5a', '#ffe8f4'],
  atmosphere: '#c070ff',
};

export const VERDANIA_LEVEL_ID = 1;
export const TERMINUS_LEVEL_ID = 12;
/** The mineral that turns in front of the camera in the intro. */
export const INTRO_MINERAL: MineralKind = 'verdanite';

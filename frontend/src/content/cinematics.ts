import type { LevelConfig, MineralKind } from './types';

/** The shots of the intro and the endings (spec 8, 8.1 and 8.2). */

export type CinematicKind = 'intro' | 'outro' | 'final';

export type CinematicShot =
  | 'intro-title'
  | 'intro-city'
  | 'intro-blackout'
  | 'intro-departure'
  | 'intro-sleep'
  | 'intro-mineral'
  | 'intro-arrival'
  | 'outro-approach'
  | 'outro-earth'
  | 'outro-near'
  | 'outro-relight'
  | 'outro-dock'
  | 'outro-wait'
  | 'outro-wormhole'
  | 'outro-beyond'
  | 'outro-ready'
  | 'outro-turn'
  | 'outro-entry'
  | 'final-rise'
  | 'final-retreat'
  | 'final-dock'
  | 'final-wormhole-home'
  | 'final-sleep'
  | 'final-arrival'
  | 'final-landing'
  | 'final-welcome'
  | 'final-festival'
  | 'final-quiet'
  | 'final-sky';

export interface ShotTiming {
  durationMs: number;
  /** Whether it ends in black. One that does not holds its last picture for as long as needed. */
  fadeOut: boolean;
  /** False when it continues the last picture, so it does not come out of black. */
  fadeIn?: boolean;
  /** How long it stays black before it fades in. */
  blackMs?: number;
}

export const CINEMATIC_FADE_MS = 700;
/**
 * Whether a cinematic builds every set before it can draw, behind the dark picture. The intro
 * shows its title as soon as that set is built, and builds the rest while the title waits for
 * Begin. An ending plays on a clock, and building a set while it plays stalls it (spec 8).
 */
export const CINEMATIC_WAITS_FOR_ALL: Record<CinematicKind, boolean> = {
  intro: false,
  outro: true,
  final: true,
};
/** How long each phrase of the loading bar stays, while a cinematic loads (spec 8, D-68). */
export const CINEMATIC_LOADING_PHRASE_MS = 1500;
/** The phrases of the loading bar of each cinematic, in order, as keys of `cinematic.loading`. */
export const CINEMATIC_LOADING_PHRASES: Record<CinematicKind, readonly string[]> = {
  intro: ['thrusters', 'route', 'storage', 'crew'],
  outro: ['comms', 'routeHome', 'storage', 'wormhole'],
  final: ['wayHome', 'sleep', 'wormhole', 'lights'],
};
/** Under reduced motion each shot is one picture, taken this far along it (spec 8.1). */
export const STILL_PROGRESS = 0.6;

export const OUTRO_ENTRY_MS = 11000;
/** Must cover the two-stage exit of `.intro[data-exiting]` in the styles. */
export const OUTRO_EXIT_DURATION_MS = 1200;
/** How long the credits take to rise across the screen (spec 8.1). */
export const OUTRO_CREDITS_MS = 30000;
/** The black and the silence between the credits and the interruption. */
export const OUTRO_PAUSE_MS = 3000;
/** The first line types out over black, and only then does the ship show. */
export const OUTRO_WAIT_BLACK_MS = 2500;
export const OUTRO_TYPE_MS_PER_CHARACTER = 32;
/** The line of the transmission where the music of the new mission starts. */
export const OUTRO_MUSIC_FROM_LINE = 1;

/** How long the credits of the final ending take to rise, over the city celebrating (spec 8.2). */
export const FINAL_CREDITS_MS = 40000;
/** How long "The End" stays on black before the overlay dissolves. */
export const FINAL_CARD_MS = 4000;
/** One firework bursts at each of these intervals, from the start of a shot that has them. */
export const FIREWORK_EVERY_MS = 1600;

/** The same as `INTRO_PARAGRAPH_DURATION_MS`, which a test checks: this layer's lint rules keep `./intro` out. */
const PARAGRAPH_MS = 9000;
const paragraph: ShotTiming = { durationMs: PARAGRAPH_MS, fadeOut: true };
/** Each shot of the ending comes out of black and goes back into it. */
const step = (durationMs: number): ShotTiming => ({ durationMs, fadeOut: true });

export const SHOTS: Record<CinematicShot, ShotTiming> = {
  'intro-title': { durationMs: 60000, fadeOut: false },
  // One continuous shot of the city, from dusk into the blackout, with no black between them.
  'intro-city': { ...paragraph, fadeOut: false },
  'intro-blackout': { ...paragraph, fadeIn: false },
  'intro-departure': paragraph,
  'intro-sleep': paragraph,
  'intro-mineral': paragraph,
  'intro-arrival': { ...paragraph, fadeOut: false },
  'outro-approach': step(14000),
  'outro-earth': step(8000),
  'outro-near': step(7000),
  'outro-relight': step(9000),
  'outro-dock': step(8000),
  'outro-wait': { ...step(6000), blackMs: OUTRO_WAIT_BLACK_MS },
  'outro-wormhole': step(11000),
  'outro-beyond': step(11000),
  'outro-ready': step(11000),
  // It goes on into the entry, so it does not end in black.
  'outro-turn': { durationMs: 7000, fadeOut: false },
  'outro-entry': step(OUTRO_ENTRY_MS),
  'final-rise': step(10000),
  'final-retreat': step(8000),
  'final-dock': step(9000),
  'final-wormhole-home': step(10000),
  'final-sleep': step(8000),
  'final-arrival': step(11000),
  'final-landing': step(10000),
  'final-welcome': step(14000),
  'final-festival': step(FINAL_CREDITS_MS),
  'final-quiet': step(9000),
  'final-sky': step(10000),
};

/** The text of a shot of the montage, in the box of the transmission. */
export type MontageCaption = 'congratulations' | 'city';

export interface OutroStep {
  shot: CinematicShot;
  durationMs: number;
  caption?: MontageCaption;
}

const timed = (shot: CinematicShot, caption?: MontageCaption): OutroStep => ({
  shot,
  durationMs: SHOTS[shot].durationMs,
  ...(caption && { caption }),
});

/** The false ending (spec 8.1). */
export const OUTRO_MONTAGE: readonly OutroStep[] = [
  timed('outro-approach', 'congratulations'),
  timed('outro-earth'),
  timed('outro-near'),
  timed('outro-relight', 'city'),
  timed('outro-dock'),
];

/** How long the congratulations stay before moving on by themselves: the whole first shot. */
export const OUTRO_CONGRATULATIONS_MS = SHOTS['outro-approach'].durationMs;

/** The lines of the transmission, whose text is `outro.line1` and so on in i18n. */
export const OUTRO_LINES: readonly OutroStep[] = [
  timed('outro-wait'),
  timed('outro-wormhole'),
  timed('outro-beyond'),
  timed('outro-ready'),
  timed('outro-turn'),
];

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

/** The world beyond the wormhole: Umbra, the first of the frontier (spec 8.1, 18.9). */
export const BEYOND_LEVEL_ID = 13;

export const VERDANIA_LEVEL_ID = 1;
export const TERMINUS_LEVEL_ID = 12;
/** The mineral that turns in front of the camera in the intro. */
export const INTRO_MINERAL: MineralKind = 'verdanite';
/** The world behind it: Crystalis, unlike Earth and unlike Verdania (spec 8). */
export const MINERAL_WORLD_LEVEL_ID = 9;

/**
 * A step of the final ending: its shot, or black, and the number of its line in i18n
 * (`final.line1` and so on), if it has one (spec 8.2).
 */
export interface FinalStep {
  shot: CinematicShot | null;
  durationMs: number;
  line?: number;
}

const finalStep = (shot: CinematicShot, line?: number): FinalStep => ({
  shot,
  durationMs: SHOTS[shot].durationMs,
  ...(line !== undefined && { line }),
});

/** The victory above Xaugora and the way home. */
export const FINAL_STORY: readonly FinalStep[] = [
  finalStep('final-rise', 1),
  finalStep('final-retreat', 2),
  finalStep('final-dock', 3),
  finalStep('final-wormhole-home', 4),
  finalStep('final-sleep'),
  finalStep('final-arrival'),
  finalStep('final-landing'),
  finalStep('final-welcome', 5),
];

/** The credits roll over this shot. */
export const FINAL_CREDITS_SHOT: CinematicShot = 'final-festival';

/** Later that night, and the last line over black. */
export const FINAL_CODA: readonly FinalStep[] = [
  finalStep('final-quiet', 6),
  finalStep('final-sky', 7),
  { shot: null, durationMs: 8000, line: 8 },
];

/** The shots where fireworks burst, each with the `firework` cue. */
export const FIREWORK_SHOTS: readonly CinematicShot[] = ['final-welcome', 'final-festival'];

/** Xaugora, where the Warlord fell. */
export const FINAL_WORLD_LEVEL_ID = 24;

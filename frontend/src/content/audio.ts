import type { TrackId } from './types';

export const TRACK_IDS: readonly TrackId[] = [
  'menu',
  'discovery',
  'heat',
  'ice',
  'dust',
  'hazard',
  'wonder',
  'storm',
  'outro',
  'farewell',
  // Region II, last so that the seeds of the earlier tracks stay the same.
  'frontier',
  'siege',
  'warlord',
];

/**
 * The tracks of the endings that no level plays. They are kept apart, after every track above, so
 * that the seeds of the level tracks stay the same (spec 8.2).
 */
export const ENDING_TRACK_IDS: readonly TrackId[] = ['homecoming'];

export const STING_IDS = ['complete', 'failure'] as const;
export type StingId = (typeof STING_IDS)[number];

export const CUE_IDS = [
  'crash',
  'deflect',
  'explosion',
  'land_soft',
  'land_hard',
  'lake_bed',
  'ignition',
  'splash',
  'surface',
  'collect',
  'item',
  'expose',
  'radar',
  'warning',
  'airlock',
  'bay_door',
  'signal',
  'achievement',
  'ui_click',
  'ui_back',
  'transmission',
  'wormhole',
  // Region II, spec 18.11
  'alien_charge',
  'alien_shot',
  'alien_destroyed',
  'relic',
  'lightning_warning',
  'thunder',
  'engine_fault',
  'meteor_impact',
  'hostile_transmission',
  // The Warlord, spec 18.11
  'warlord_arrival',
  'shield_down',
  'warlord_destroyed',
  // The final ending, spec 8.2
  'firework',
] as const;
export type CueId = (typeof CUE_IDS)[number];

export const LOOP_IDS = ['thrusters', 'boost', 'turbines', 'laser', 'wind', 'underwater'] as const;
export type LoopId = (typeof LOOP_IDS)[number];

export const trackUrl = (id: TrackId) => `/audio/music/${id}.wav`;
export const stingUrl = (id: StingId) => `/audio/music/sting_${id}.wav`;
export const cueUrl = (id: CueId) => `/audio/sfx/${id}.wav`;
export const loopUrl = (id: LoopId) => `/audio/sfx/loop_${id}.wav`;

export const CROSSFADE_SECONDS = 1;
export const STING_FADE_SECONDS = 0.3;
export const LOOP_FADE_SECONDS = 0.08;
/** A change in a loop's volume smaller than this is not worth an update. */
export const LOOP_GAIN_STEP = 0.02;

export const WARNING_INTERVAL_SECONDS = 4;
export const LOW_RESOURCE_FRACTION = 0.2;

export const WIND_FULL_STRENGTH = 8;
export const WIND_MIN_GAIN = 0.15;

export const UNDERWATER_CUTOFF_HZ = 500;
export const OPEN_CUTOFF_HZ = 20000;
export const CUTOFF_FADE_SECONDS = 0.15;

export const CRASH_RATE = { asteroid: 1, pirate: 1.25, bolt: 1.1, alien: 0.8 };
export const RADAR_RATE = { nothing: 1, strongSignal: 1.25, inRange: 1.5 };
export const SIGNAL_RATE = { green: 1, allGreen: 1.5 };

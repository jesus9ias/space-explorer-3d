export type AchievementId =
  | 'first_steps'
  | 'feather'
  | 'no_scratch'
  | 'three_stars'
  | 'all_stars'
  | 'fumes'
  | 'prospector_a'
  | 'one_shot'
  | 'diver'
  | 'dodger'
  | 'boost'
  | 'collector'
  | 'full_bay'
  | 'returning'
  | 'no_modules'
  | 'hopper'
  | 'boom'
  | 'last_world';

export interface Achievement {
  id: AchievementId;
  /** Shows as "???" until earned. */
  hidden: boolean;
}

/** The catalog of spec 7.9, in the order the screen lists it. Names come from i18n. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first_steps', hidden: false },
  { id: 'feather', hidden: false },
  { id: 'no_scratch', hidden: false },
  { id: 'three_stars', hidden: false },
  { id: 'all_stars', hidden: false },
  { id: 'fumes', hidden: false },
  { id: 'prospector_a', hidden: false },
  { id: 'one_shot', hidden: false },
  { id: 'diver', hidden: false },
  { id: 'dodger', hidden: false },
  { id: 'boost', hidden: false },
  { id: 'collector', hidden: false },
  { id: 'full_bay', hidden: false },
  { id: 'returning', hidden: false },
  { id: 'no_modules', hidden: false },
  { id: 'hopper', hidden: true },
  { id: 'boom', hidden: true },
  { id: 'last_world', hidden: false },
];

/** The thresholds of spec 7.9 (D-26). */
export const ACHIEVEMENT_RULES = {
  FIRST_LEVEL_ID: 1,
  MAX_STARS: 3,
  FEATHER_IMPACT: 2,
  FUMES_PERCENT: 3,
  LATE_LEVEL_ID: 6,
  BOOST_RATIO: 0.8,
  COLLECTOR_MODULES: 6,
  HOPS: 20,
  EXPLOSIONS: 10,
} as const;

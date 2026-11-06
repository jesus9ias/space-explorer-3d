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

/** Decoration only. It changes no rule and no score (spec 7.9). */
export const ACHIEVEMENT_TIERS = ['bronze', 'silver', 'gold'] as const;
export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];

export interface Achievement {
  id: AchievementId;
  /** Shows as "???" until earned. */
  hidden: boolean;
  tier: AchievementTier;
}

/** The catalog of spec 7.9, in the order the screen lists it. Names come from i18n. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first_steps', hidden: false, tier: 'bronze' },
  { id: 'feather', hidden: false, tier: 'silver' },
  { id: 'no_scratch', hidden: false, tier: 'silver' },
  { id: 'three_stars', hidden: false, tier: 'silver' },
  { id: 'all_stars', hidden: false, tier: 'gold' },
  { id: 'fumes', hidden: false, tier: 'silver' },
  { id: 'prospector_a', hidden: false, tier: 'bronze' },
  { id: 'one_shot', hidden: false, tier: 'silver' },
  { id: 'diver', hidden: false, tier: 'bronze' },
  { id: 'dodger', hidden: false, tier: 'silver' },
  { id: 'boost', hidden: false, tier: 'bronze' },
  { id: 'collector', hidden: false, tier: 'silver' },
  { id: 'full_bay', hidden: false, tier: 'gold' },
  { id: 'returning', hidden: false, tier: 'bronze' },
  { id: 'no_modules', hidden: false, tier: 'gold' },
  { id: 'hopper', hidden: true, tier: 'bronze' },
  { id: 'boom', hidden: true, tier: 'bronze' },
  { id: 'last_world', hidden: false, tier: 'gold' },
];

export function achievementTier(id: AchievementId): AchievementTier {
  const found = ACHIEVEMENTS.find((achievement) => achievement.id === id);
  if (!found) throw new Error(`Unknown achievement: ${id}`);
  return found.tier;
}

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

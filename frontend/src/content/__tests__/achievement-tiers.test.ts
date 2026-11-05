// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, achievementTier, type AchievementId } from '../achievements';

/** The Tier column of spec 7.9. */
const TIERS: Record<AchievementId, 'bronze' | 'silver' | 'gold'> = {
  first_steps: 'bronze',
  feather: 'silver',
  no_scratch: 'silver',
  three_stars: 'silver',
  all_stars: 'gold',
  fumes: 'silver',
  prospector_a: 'bronze',
  one_shot: 'silver',
  diver: 'bronze',
  dodger: 'silver',
  boost: 'bronze',
  collector: 'silver',
  full_bay: 'gold',
  returning: 'bronze',
  no_modules: 'gold',
  hopper: 'bronze',
  boom: 'bronze',
  last_world: 'gold',
};

describe('T-CON: achievement tiers', () => {
  it.each(ACHIEVEMENTS.map(({ id }) => id))('%s has the tier of the spec', (id) => {
    expect(achievementTier(id)).toBe(TIERS[id]);
  });

  it('keeps 7 bronze, 7 silver and 4 gold', () => {
    const count = (tier: string) => ACHIEVEMENTS.filter((item) => item.tier === tier).length;
    expect([count('bronze'), count('silver'), count('gold')]).toEqual([7, 7, 4]);
  });
});

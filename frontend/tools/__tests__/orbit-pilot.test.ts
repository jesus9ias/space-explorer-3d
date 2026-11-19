// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LEVELS, levelById } from '../../src/content/levels';
import { flyOrbit, measureOrbit, ORBIT_SEEDS } from '../orbit-pilot';

describe('T-HUNT: the orbit pilot (spec 19.5)', () => {
  it('flies the same orbit for the same seed', () => {
    const level = levelById(24);
    expect(flyOrbit(level, 11)).toEqual(flyOrbit(level, 11));
  });

  it('is hit less than a pilot that does nothing', () => {
    const level = levelById(10);
    let dodging = 0;
    let idle = 0;
    for (let seed = 1; seed <= 5; seed++) {
      dodging += flyOrbit(level, seed).hpLost;
      idle += flyOrbit(level, seed, { idle: true }).hpLost;
    }
    expect(dodging).toBeLessThan(idle);
  });

  it.each(LEVELS.map((level) => [level.id, level.name, level] as const))(
    'holds the rules of spec 19.5 on level %i, %s',
    (_id, _name, level) => {
      const { reachedEntry, meanHpLost } = measureOrbit(level);
      expect(reachedEntry, 'runs that reach ENTRY').toBe(ORBIT_SEEDS);
      expect(meanHpLost, 'HP lost on average').toBeLessThanOrEqual(1);
    },
  );
});

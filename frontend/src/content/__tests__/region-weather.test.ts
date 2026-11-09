// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { levelsOfRegion } from '../levels';

type Hazard = 'lightning' | 'gusts' | 'ionStorm' | 'night' | 'meteors';

/** The Weather column of the table in spec 18.9. */
const EXPECTED: Record<number, Hazard[]> = {
  13: ['night'],
  14: ['meteors'],
  15: ['lightning'],
  16: ['gusts'],
  17: ['ionStorm'],
  18: ['lightning', 'gusts'],
  19: ['night', 'gusts'],
  20: ['ionStorm'],
  21: ['lightning', 'gusts', 'ionStorm'],
  22: ['meteors', 'lightning'],
  23: ['lightning', 'ionStorm'],
  24: ['lightning', 'gusts', 'meteors'],
};

const HAZARDS: Hazard[] = ['lightning', 'gusts', 'ionStorm', 'night', 'meteors'];

describe('T-CONTENT: the weather of Region II (spec 18.9)', () => {
  it('gives each level exactly the hazards of its row', () => {
    for (const level of levelsOfRegion(2)) {
      const hazards = HAZARDS.filter((hazard) => level.weather?.[hazard]);
      expect(hazards.sort(), level.name).toEqual([...EXPECTED[level.id]!].sort());
    }
  });

  it('keeps every interval ordered and longer than the warning', () => {
    for (const level of levelsOfRegion(2)) {
      for (const hazard of [level.weather?.lightning, level.weather?.meteors]) {
        if (!hazard) continue;
        const [min, max] = hazard.interval;
        expect(min, level.name).toBeGreaterThan(1.5);
        expect(max, level.name).toBeGreaterThanOrEqual(min);
      }
      const gusts = level.weather?.gusts;
      if (gusts) {
        expect(gusts.strength, level.name).toBeGreaterThan(0);
        expect(gusts.duration, level.name).toBeGreaterThan(0);
        expect(gusts.interval[1], level.name).toBeGreaterThanOrEqual(gusts.interval[0]);
      }
    }
  });

  it('gives Region I no weather', () => {
    for (const level of levelsOfRegion(1)) expect(level.weather, level.name).toBeUndefined();
  });
});

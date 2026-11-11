// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lightsOn, signalGreens } from '../cinematic';

describe('T-CINEMA: lights that come on in sequence', () => {
  it('are all off at the start and all on at the end', () => {
    expect(lightsOn(0, 12)).toBe(0);
    expect(lightsOn(1, 12)).toBe(12);
    expect(lightsOn(2, 12)).toBe(12);
    expect(lightsOn(-1, 12)).toBe(0);
  });

  it('come on one by one, never going back', () => {
    let last = 0;
    const seen = new Set<number>();
    for (let i = 0; i <= 1000; i++) {
      const on = lightsOn(i / 1000, 12);
      expect(Number.isInteger(on)).toBe(true);
      expect(on).toBeGreaterThanOrEqual(last);
      expect(on - last).toBeLessThanOrEqual(1);
      seen.add(on);
      last = on;
    }
    expect(seen.size).toBe(13);
  });

  it('is what the signal of the bay already does with three lights', () => {
    for (const k of [0, 0.2, 0.34, 0.5, 0.67, 0.9, 1]) {
      expect(signalGreens(k)).toBe(lightsOn(k, 3));
    }
  });
});

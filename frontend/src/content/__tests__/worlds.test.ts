import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { WORLD_ICONS, WORLD_LOOKS } from '../worlds';

describe('T-CON: world looks', () => {
  it('has a look for every world', () => {
    expect(Object.keys(WORLD_LOOKS).sort()).toEqual(Object.keys(WORLD_ICONS).sort());
  });

  it('gives every world in the campaign a look of its own', () => {
    const worlds = [...new Set(LEVELS.map((level) => level.worldType))];
    const looks = worlds.map((world) => JSON.stringify(WORLD_LOOKS[world]));
    expect(new Set(looks).size).toBe(worlds.length);
  });

  it('keeps the particles cheap', () => {
    for (const { particles } of Object.values(WORLD_LOOKS)) {
      expect(particles.count).toBeGreaterThan(0);
      expect(particles.count).toBeLessThanOrEqual(600);
    }
  });
});

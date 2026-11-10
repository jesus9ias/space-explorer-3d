// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { MINERAL_WORLD_LEVEL_ID, SHOTS, VERDANIA_LEVEL_ID } from '../cinematics';
import { levelById } from '../levels';

describe('T-CINEMA: the city of the intro', () => {
  it('goes from dusk to the blackout in one continuous shot', () => {
    expect(SHOTS['intro-city'].fadeOut).toBe(false);
    expect(SHOTS['intro-blackout'].fadeIn).toBe(false);
  });
});

describe('T-CINEMA: the world behind the mineral', () => {
  it('is Crystalis, a world unlike Earth and unlike Verdania (spec 8)', () => {
    expect(levelById(MINERAL_WORLD_LEVEL_ID).name).toBe('Crystalis');
    expect(MINERAL_WORLD_LEVEL_ID).not.toBe(VERDANIA_LEVEL_ID);
  });
});

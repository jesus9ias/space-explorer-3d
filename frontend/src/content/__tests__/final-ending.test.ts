// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json' with { type: 'json' };
import es from '../../i18n/es.json' with { type: 'json' };
import {
  FINAL_CARD_MS,
  FINAL_CODA,
  FINAL_CREDITS_MS,
  FINAL_CREDITS_SHOT,
  FINAL_STORY,
  FINAL_WORLD_LEVEL_ID,
  FIREWORK_EVERY_MS,
  FIREWORK_SHOTS,
  SHOTS,
} from '../cinematics';
import { LAST_LEVEL_ID } from '../levels';

describe('T-CINEMA: the timeline of the final ending (spec 8.2)', () => {
  it('has the victory and the way home, in order, with their lengths and lines', () => {
    expect(FINAL_STORY.map((step) => step.shot)).toEqual([
      'final-rise',
      'final-retreat',
      'final-dock',
      'final-wormhole-home',
      'final-sleep',
      'final-arrival',
      'final-landing',
      'final-welcome',
    ]);
    expect(FINAL_STORY.map((step) => step.durationMs)).toEqual([
      10000, 8000, 9000, 10000, 8000, 11000, 10000, 14000,
    ]);
    expect(FINAL_STORY.map((step) => step.line ?? null)).toEqual([1, 2, 3, 4, null, null, null, 5]);
  });

  it('rolls the credits for 40 s over the city celebrating', () => {
    expect(FINAL_CREDITS_MS).toBe(40000);
    expect(FINAL_CREDITS_SHOT).toBe('final-festival');
    expect(SHOTS[FINAL_CREDITS_SHOT].durationMs).toBe(FINAL_CREDITS_MS);
  });

  it('closes with the coda, its last line over black, and a title card of 4 s', () => {
    expect(FINAL_CODA.map((step) => step.shot)).toEqual(['final-quiet', 'final-sky', null]);
    expect(FINAL_CODA.map((step) => step.durationMs)).toEqual([9000, 10000, 8000]);
    expect(FINAL_CODA.map((step) => step.line)).toEqual([6, 7, 8]);
    expect(FINAL_CARD_MS).toBe(4000);
  });

  it('gives every shot its own timing, coming out of black and going back into it', () => {
    for (const { shot, durationMs } of [...FINAL_STORY, ...FINAL_CODA]) {
      if (shot === null) continue;
      expect(SHOTS[shot].durationMs).toBe(durationMs);
      expect(SHOTS[shot].fadeOut).toBe(true);
    }
  });

  it('has every line and the title card in both languages', () => {
    for (let line = 1; line <= 8; line++) {
      const key = `line${line}` as keyof typeof en.final;
      expect(en.final[key]).toBeTruthy();
      expect(es.final[key]).toBeTruthy();
    }
    expect(en.final.theEnd).toBe('The End');
    expect(es.final.theEnd).toBe('Fin');
    expect(en.final.line1).toBe(
      'Explorer, this is Central Command. Confirmed: the Warlord has fallen, and the key is on board.',
    );
    expect(es.final.line5).toBe(
      'Bienvenido a casa, explorador. Gracias a ti, el futuro de la Tierra está garantizado por mucho tiempo.',
    );
    expect(es.final.line7).toBe('El universo es vasto, y aún queda mucho por explorar.');
  });

  it('starts above Xaugora, the last world of the game', () => {
    expect(FINAL_WORLD_LEVEL_ID).toBe(LAST_LEVEL_ID);
  });

  it('bursts fireworks over the welcome and the credits only', () => {
    expect(FIREWORK_SHOTS).toEqual(['final-welcome', 'final-festival']);
    expect(FIREWORK_EVERY_MS).toBeGreaterThan(0);
  });
});

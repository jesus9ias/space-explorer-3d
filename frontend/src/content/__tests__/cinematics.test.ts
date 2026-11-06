// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  INTRO_PARAGRAPH_SHOTS,
  INTRO_TITLE_SHOT,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  SHOTS,
} from '../cinematics';
import { INTRO_PARAGRAPH_COUNT, INTRO_PARAGRAPH_DURATION_MS } from '../intro';

describe('T-CINEMA: the shots of the story', () => {
  it('has a shot for each paragraph of the intro, in the order of spec 8', () => {
    expect(INTRO_PARAGRAPH_SHOTS).toEqual([
      'intro-city',
      'intro-blackout',
      'intro-departure',
      'intro-sleep',
      'intro-mineral',
      'intro-arrival',
    ]);
    expect(INTRO_PARAGRAPH_SHOTS).toHaveLength(INTRO_PARAGRAPH_COUNT);
    expect(INTRO_TITLE_SHOT).toBe('intro-title');
  });

  it('lasts each paragraph of the intro for as long as the paragraph', () => {
    for (const shot of INTRO_PARAGRAPH_SHOTS) {
      expect(SHOTS[shot].durationMs).toBe(INTRO_PARAGRAPH_DURATION_MS);
    }
  });

  it('has the lines of the transmission of spec 8.1', () => {
    expect(OUTRO_LINES.map((line) => line.shot)).toEqual([
      'outro-earth',
      'outro-wormhole',
      'outro-beyond',
      'outro-dock',
      'outro-turn',
    ]);
    expect(OUTRO_LINES.map((line) => line.durationMs)).toEqual([6000, 11000, 11000, 11000, 7000]);
    for (const { shot, durationMs } of OUTRO_LINES) {
      expect(SHOTS[shot].durationMs).toBe(durationMs);
    }
  });

  it('ends in the wormhole', () => {
    expect(OUTRO_ENTRY_SHOT).toBe('outro-entry');
    expect(SHOTS[OUTRO_ENTRY_SHOT].durationMs).toBe(11000);
  });
});

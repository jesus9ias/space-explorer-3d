// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  INTRO_PARAGRAPH_SHOTS,
  INTRO_TITLE_SHOT,
  OUTRO_CONGRATULATIONS_MS,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  OUTRO_PAUSE_MS,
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
      'outro-wait',
      'outro-wormhole',
      'outro-beyond',
      'outro-dock',
      'outro-turn',
    ]);
    expect(OUTRO_LINES.map((line) => line.durationMs)).toEqual([4500, 11000, 11000, 11000, 7000]);
  });

  it('holds the shot of the interruption through the pause and its line', () => {
    expect(OUTRO_PAUSE_MS).toBe(2000);
    expect(SHOTS['outro-wait'].durationMs).toBe(OUTRO_PAUSE_MS + OUTRO_LINES[0]!.durationMs);
    expect(SHOTS['outro-wait'].fadeIn).toBe(false);
    for (const { shot, durationMs } of OUTRO_LINES.slice(1)) {
      expect(SHOTS[shot].durationMs).toBe(durationMs);
    }
  });

  it('lets the lander arrive before the congratulations move on', () => {
    expect(OUTRO_CONGRATULATIONS_MS).toBeGreaterThan(SHOTS['outro-approach'].durationMs * 0.85);
  });

  it('ends in the wormhole', () => {
    expect(OUTRO_ENTRY_SHOT).toBe('outro-entry');
    expect(SHOTS[OUTRO_ENTRY_SHOT].durationMs).toBe(11000);
  });
});

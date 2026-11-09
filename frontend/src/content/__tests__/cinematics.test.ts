// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  INTRO_PARAGRAPH_SHOTS,
  INTRO_TITLE_SHOT,
  OUTRO_APPROACH_SHOT,
  OUTRO_CONGRATULATIONS_MS,
  OUTRO_CREDITS_MS,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  OUTRO_MONTAGE,
  OUTRO_MUSIC_FROM_LINE,
  OUTRO_PAUSE_MS,
  OUTRO_WAIT_BLACK_MS,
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

  it('has the montage of the false ending of spec 8.1', () => {
    expect(OUTRO_MONTAGE.map((step) => step.shot)).toEqual([
      'outro-approach',
      'outro-earth',
      'outro-near',
      'outro-relight',
      'outro-dock',
    ]);
    expect(OUTRO_MONTAGE.map((step) => step.durationMs)).toEqual([14000, 8000, 7000, 9000, 8000]);
    expect(OUTRO_MONTAGE.map((step) => step.caption ?? null)).toEqual([
      'congratulations',
      null,
      null,
      'city',
      null,
    ]);
    for (const { shot, durationMs } of OUTRO_MONTAGE) {
      expect(SHOTS[shot].durationMs).toBe(durationMs);
      expect(SHOTS[shot].fadeOut).toBe(true);
    }
  });

  it('keeps the congratulations for the whole first shot', () => {
    expect(OUTRO_APPROACH_SHOT).toBe('outro-approach');
    expect(OUTRO_CONGRATULATIONS_MS).toBe(OUTRO_MONTAGE[0]!.durationMs);
  });

  it('rolls the credits, and then pauses in silence', () => {
    expect(OUTRO_CREDITS_MS).toBe(30000);
    expect(OUTRO_PAUSE_MS).toBe(3000);
  });

  it('has the lines of the transmission of spec 8.1', () => {
    expect(OUTRO_LINES.map((line) => line.shot)).toEqual([
      'outro-wait',
      'outro-wormhole',
      'outro-beyond',
      'outro-ready',
      'outro-turn',
    ]);
    expect(OUTRO_LINES.map((line) => line.durationMs)).toEqual([6000, 11000, 11000, 11000, 7000]);
    for (const { shot, durationMs } of OUTRO_LINES) {
      expect(SHOTS[shot].durationMs).toBe(durationMs);
    }
  });

  it('starts the first line over black, and only then shows the ship', () => {
    expect(OUTRO_WAIT_BLACK_MS).toBe(2500);
    expect(SHOTS['outro-wait'].blackMs).toBe(OUTRO_WAIT_BLACK_MS);
    expect(OUTRO_WAIT_BLACK_MS).toBeLessThan(SHOTS['outro-wait'].durationMs);
  });

  it('starts the music of the new mission with the second line', () => {
    expect(OUTRO_MUSIC_FROM_LINE).toBe(1);
  });

  it('ends in the wormhole', () => {
    expect(OUTRO_ENTRY_SHOT).toBe('outro-entry');
    expect(SHOTS[OUTRO_ENTRY_SHOT].durationMs).toBe(11000);
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  FINAL_CARD_MS,
  FINAL_CODA,
  FINAL_CREDITS_MS,
  FINAL_CREDITS_SHOT,
  FINAL_STORY,
} from '../../content/cinematics';
import type { FinalView } from '../../intro/final-view';
import {
  finalIntroMusic,
  finalLine,
  finalReducer,
  finalShot,
  finalStepMs,
  finalTrack,
  initialFinal,
} from '../final-state';

const view = (phase: FinalView['phase'], step = 0): FinalView => ({
  phase,
  step,
  exiting: false,
});

describe('T-CINEMA: the state of the final ending', () => {
  it('starts with the first shot of the victory', () => {
    expect(initialFinal()).toEqual(view('story', 0));
  });

  it('goes through the story, the credits, the coda, the title card and the exit', () => {
    let state = initialFinal();
    for (let step = 1; step < FINAL_STORY.length; step++) {
      state = finalReducer(state, { type: 'advance' });
      expect(state).toEqual(view('story', step));
    }
    state = finalReducer(state, { type: 'advance' });
    expect(state).toEqual(view('credits'));
    for (let step = 0; step < FINAL_CODA.length; step++) {
      state = finalReducer(state, { type: 'advance' });
      expect(state).toEqual(view('coda', step));
    }
    state = finalReducer(state, { type: 'advance' });
    expect(state).toEqual(view('card'));
    state = finalReducer(state, { type: 'advance' });
    expect(state.exiting).toBe(true);
  });

  it('can be skipped at any step, and nothing moves it once it is leaving', () => {
    for (const state of [view('story', 0), view('credits'), view('coda', 1), view('card')]) {
      const skipped = finalReducer(state, { type: 'skip' });
      expect(skipped).toEqual({ ...state, exiting: true });
      expect(finalReducer(skipped, { type: 'advance' })).toBe(skipped);
    }
  });

  it('draws the shot of each step, the festival under the credits and black under the card', () => {
    expect(finalShot(view('story', 0))).toBe('final-rise');
    expect(finalShot(view('story', 7))).toBe('final-welcome');
    expect(finalShot(view('credits'))).toBe(FINAL_CREDITS_SHOT);
    expect(finalShot(view('coda', 0))).toBe('final-quiet');
    expect(finalShot(view('coda', 2))).toBeNull();
    expect(finalShot(view('card'))).toBeNull();
  });

  it('lasts each step for its time', () => {
    expect(finalStepMs(view('story', 3))).toBe(FINAL_STORY[3]!.durationMs);
    expect(finalStepMs(view('credits'))).toBe(FINAL_CREDITS_MS);
    expect(finalStepMs(view('coda', 1))).toBe(FINAL_CODA[1]!.durationMs);
    expect(finalStepMs(view('card'))).toBe(FINAL_CARD_MS);
  });

  it('shows the line of each step, and none on the shots without one', () => {
    expect(finalLine(view('story', 0))).toBe(1);
    expect(finalLine(view('story', 4))).toBeNull();
    expect(finalLine(view('story', 7))).toBe(5);
    expect(finalLine(view('credits'))).toBeNull();
    expect(finalLine(view('coda', 2))).toBe(8);
    expect(finalLine(view('card'))).toBeNull();
  });

  it('plays homecoming through the credits, and the intro’s own music from the coda', () => {
    expect(finalTrack(view('story', 0))).toBe('homecoming');
    expect(finalTrack(view('credits'))).toBe('homecoming');
    expect(finalTrack(view('coda', 0))).toBeNull();
    expect(finalTrack(view('card'))).toBeNull();
    expect(finalIntroMusic(view('story', 7))).toBe(false);
    expect(finalIntroMusic(view('credits'))).toBe(false);
    expect(finalIntroMusic(view('coda', 0))).toBe(true);
    expect(finalIntroMusic(view('card'))).toBe(true);
  });
});

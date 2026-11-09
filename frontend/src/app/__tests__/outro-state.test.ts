// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  OUTRO_CREDITS_MS,
  OUTRO_ENTRY_MS,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  OUTRO_MONTAGE,
  OUTRO_MUSIC_FROM_LINE,
  OUTRO_PAUSE_MS,
} from '../../content/cinematics';
import type { OutroView } from '../../intro/outro-view';
import {
  initialOutro,
  outroReducer,
  outroShot,
  outroSkippable,
  outroStepMs,
  outroTrack,
} from '../outro-state';

const view = (phase: OutroView['phase'], line = 0): OutroView => ({
  phase,
  line,
  exiting: false,
});

describe('T-CINEMA: the state of the ending', () => {
  it('starts a replay with the first shot of the montage', () => {
    expect(initialOutro('replay')).toEqual(view('montage', 0));
  });

  it('goes on with the montage when the congratulations move on by themselves', () => {
    expect(initialOutro('montage')).toEqual(view('montage', 1));
  });

  it('goes straight to the credits from Back to missions', () => {
    expect(initialOutro('credits')).toEqual(view('credits'));
  });

  it('goes through the montage, the credits, the pause, every line, the entry and the exit', () => {
    let state = initialOutro('replay');
    for (let line = 1; line < OUTRO_MONTAGE.length; line++) {
      state = outroReducer(state, { type: 'advance' });
      expect(state).toEqual(view('montage', line));
    }
    state = outroReducer(state, { type: 'advance' });
    expect(state).toEqual(view('credits'));
    state = outroReducer(state, { type: 'advance' });
    expect(state).toEqual(view('pause'));
    state = outroReducer(state, { type: 'advance' });
    expect(state).toEqual(view('message', 0));
    for (let line = 1; line < OUTRO_LINES.length; line++) {
      state = outroReducer(state, { type: 'advance' });
      expect(state).toEqual(view('message', line));
    }
    state = outroReducer(state, { type: 'advance' });
    expect(state).toEqual(view('entry'));
    state = outroReducer(state, { type: 'advance' });
    expect(state.exiting).toBe(true);
  });

  it('skips to the exit', () => {
    expect(outroReducer(view('message', 2), { type: 'skip' }).exiting).toBe(true);
  });

  it('does not move on once it is leaving', () => {
    const leaving = outroReducer(view('message'), { type: 'skip' });
    expect(outroReducer(leaving, { type: 'advance' })).toEqual(leaving);
  });

  it('knows the shot and the length of each step', () => {
    OUTRO_MONTAGE.forEach(({ shot, durationMs }, line) => {
      expect(outroShot(view('montage', line))).toBe(shot);
      expect(outroStepMs(view('montage', line))).toBe(durationMs);
    });
    expect(outroShot(view('credits'))).toBeNull();
    expect(outroStepMs(view('credits'))).toBe(OUTRO_CREDITS_MS);
    expect(outroShot(view('pause'))).toBeNull();
    expect(outroStepMs(view('pause'))).toBe(OUTRO_PAUSE_MS);
    OUTRO_LINES.forEach(({ shot, durationMs }, line) => {
      expect(outroShot(view('message', line))).toBe(shot);
      expect(outroStepMs(view('message', line))).toBe(durationMs);
    });
    expect(outroShot(view('entry'))).toBe(OUTRO_ENTRY_SHOT);
    expect(outroStepMs(view('entry'))).toBe(OUTRO_ENTRY_MS);
  });

  it('plays the farewell until the credits end, then silence, then the new mission', () => {
    expect(outroTrack(view('montage', 0))).toBe('farewell');
    expect(outroTrack(view('montage', OUTRO_MONTAGE.length - 1))).toBe('farewell');
    expect(outroTrack(view('credits'))).toBe('farewell');
    expect(outroTrack(view('pause'))).toBeNull();
    for (let line = 0; line < OUTRO_MUSIC_FROM_LINE; line++) {
      expect(outroTrack(view('message', line))).toBeNull();
    }
    for (let line = OUTRO_MUSIC_FROM_LINE; line < OUTRO_LINES.length; line++) {
      expect(outroTrack(view('message', line))).toBe('outro');
    }
    expect(outroTrack(view('entry'))).toBe('outro');
  });

  it('cannot be skipped before the transmission the first time', () => {
    for (let line = 0; line < OUTRO_MONTAGE.length; line++) {
      expect(outroSkippable(view('montage', line), false)).toBe(false);
    }
    expect(outroSkippable(view('credits'), false)).toBe(false);
    expect(outroSkippable(view('pause'), false)).toBe(false);
    expect(outroSkippable(view('message', 0), false)).toBe(true);
    expect(outroSkippable(view('entry'), false)).toBe(true);
  });

  it('can always be skipped in a replay', () => {
    for (const phase of ['montage', 'credits', 'pause', 'message', 'entry'] as const) {
      expect(outroSkippable(view(phase), true)).toBe(true);
    }
  });
});

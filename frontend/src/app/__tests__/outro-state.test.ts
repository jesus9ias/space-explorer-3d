// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  OUTRO_APPROACH_SHOT,
  OUTRO_ENTRY_MS,
  OUTRO_ENTRY_SHOT,
  OUTRO_LINES,
  OUTRO_PAUSE_MS,
  OUTRO_REPLAY_APPROACH_MS,
} from '../../content/cinematics';
import { initialOutro, outroReducer, outroShot, outroStepMs } from '../outro-state';

describe('T-CINEMA: the state of the ending', () => {
  it('starts with the pause after the congratulations screen', () => {
    expect(initialOutro(false)).toEqual({ phase: 'pause', line: 0, exiting: false });
  });

  it('starts with the approach when it is replayed', () => {
    expect(initialOutro(true)).toEqual({ phase: 'approach', line: 0, exiting: false });
  });

  it('goes through the pause, every line, the entry and the exit', () => {
    let view = initialOutro(true);
    view = outroReducer(view, { type: 'advance' });
    expect(view).toEqual({ phase: 'pause', line: 0, exiting: false });
    view = outroReducer(view, { type: 'advance' });
    expect(view).toEqual({ phase: 'message', line: 0, exiting: false });
    for (let line = 1; line < OUTRO_LINES.length; line++) {
      view = outroReducer(view, { type: 'advance' });
      expect(view.line).toBe(line);
    }
    view = outroReducer(view, { type: 'advance' });
    expect(view.phase).toBe('entry');
    expect(view.exiting).toBe(false);
    view = outroReducer(view, { type: 'advance' });
    expect(view.exiting).toBe(true);
  });

  it('skips to the exit from anywhere', () => {
    expect(outroReducer(initialOutro(false), { type: 'skip' }).exiting).toBe(true);
  });

  it('does not move on once it is leaving', () => {
    const leaving = outroReducer(initialOutro(false), { type: 'skip' });
    expect(outroReducer(leaving, { type: 'advance' })).toEqual(leaving);
  });

  it('knows the shot and the length of each step', () => {
    expect(outroShot(initialOutro(true))).toBe(OUTRO_APPROACH_SHOT);
    expect(outroStepMs(initialOutro(true))).toBe(OUTRO_REPLAY_APPROACH_MS);
    expect(outroShot(initialOutro(false))).toBe(OUTRO_LINES[0]!.shot);
    expect(outroStepMs(initialOutro(false))).toBe(OUTRO_PAUSE_MS);
    OUTRO_LINES.forEach(({ shot, durationMs }, line) => {
      const view = { phase: 'message', line, exiting: false } as const;
      expect(outroShot(view)).toBe(shot);
      expect(outroStepMs(view)).toBe(durationMs);
    });
    const entry = { phase: 'entry', line: 0, exiting: false } as const;
    expect(outroShot(entry)).toBe(OUTRO_ENTRY_SHOT);
    expect(outroStepMs(entry)).toBe(OUTRO_ENTRY_MS);
  });
});

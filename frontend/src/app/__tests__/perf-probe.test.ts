import { describe, expect, it } from 'vitest';
import { summarizeFrames } from '../perf-probe';

describe('summarizeFrames', () => {
  it('gives the average frame rate', () => {
    expect(summarizeFrames(Array(100).fill(20)).fps).toBeCloseTo(50, 6);
  });

  it('gives the 1% low from the slowest frames', () => {
    const frames = [...Array<number>(99).fill(10), 40];
    const summary = summarizeFrames(frames);
    expect(summary.lowFps).toBeCloseTo(25, 6);
    expect(summary.worstMs).toBe(40);
  });

  it('handles no frames', () => {
    expect(summarizeFrames([])).toEqual({ fps: 0, lowFps: 0, worstMs: 0 });
  });
});

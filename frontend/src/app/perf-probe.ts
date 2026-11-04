export interface FrameSummary {
  fps: number;
  lowFps: number;
  worstMs: number;
}

/** Average frame rate, 1% lows and the largest stall, for the budgets in spec 10.1. */
export function summarizeFrames(frameMs: readonly number[]): FrameSummary {
  if (frameMs.length === 0) return { fps: 0, lowFps: 0, worstMs: 0 };
  const sorted = [...frameMs].sort((a, b) => b - a);
  const slowestCount = Math.max(1, Math.floor(sorted.length / 100));
  const average = (values: readonly number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    fps: 1000 / average(frameMs),
    lowFps: 1000 / average(sorted.slice(0, slowestCount)),
    worstMs: sorted[0]!,
  };
}

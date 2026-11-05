export const QUALITY_LEVELS = ['low', 'medium', 'high'] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];

export interface QualityPreset {
  planetDetail: number;
  maxPixelRatio: number;
  patchResolution: number;
  /** Fraction of a world's particles that are drawn. */
  particleDensity: number;
}

/** Medium is what section 10.1 measured. High only raises the pixel ratio (D-29). */
export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: { planetDetail: 40, maxPixelRatio: 0.75, patchResolution: 120, particleDensity: 0.5 },
  medium: { planetDetail: 100, maxPixelRatio: 1, patchResolution: 180, particleDensity: 1 },
  high: { planetDetail: 100, maxPixelRatio: 2, patchResolution: 180, particleDensity: 1 },
};

/** Milliseconds per drawing of the benchmark above which the machine is given Low. */
export const BENCHMARK_LOW_ABOVE_MS = 12;

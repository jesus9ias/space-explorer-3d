import { describe, expect, it } from 'vitest';
import { QUALITY_PRESETS } from '../../content/quality';
import { qualityFromBenchmark, renderQualityFor } from '../quality';

describe('T-QUA: graphics quality', () => {
  it('scales everything the spec names, from low to medium', () => {
    const { low, medium } = QUALITY_PRESETS;
    expect(low.planetDetail).toBeLessThan(medium.planetDetail);
    expect(low.maxPixelRatio).toBeLessThan(medium.maxPixelRatio);
    expect(low.patchResolution).toBeLessThan(medium.patchResolution);
  });

  it('keeps medium at the values that were measured (spec 10.1)', () => {
    expect(QUALITY_PRESETS.medium).toMatchObject({
      planetDetail: 100,
      maxPixelRatio: 1,
      patchResolution: 180,
    });
  });

  it('raises only the pixel ratio on high', () => {
    const { medium, high } = QUALITY_PRESETS;
    expect(high.maxPixelRatio).toBe(2);
    expect(high.planetDetail).toBe(medium.planetDetail);
    expect(high.patchResolution).toBe(medium.patchResolution);
  });

  it('never goes above the screen', () => {
    expect(renderQualityFor('high', 1).pixelRatio).toBe(1);
    expect(renderQualityFor('high', 3).pixelRatio).toBe(2);
    expect(renderQualityFor('medium', 1.5).pixelRatio).toBe(1);
  });

  it('picks medium on a fast machine and low on a slow one, and never high (D-29)', () => {
    expect(qualityFromBenchmark(1)).toBe('medium');
    expect(qualityFromBenchmark(1000)).toBe('low');
  });

  it('stays on the default when nothing could be measured', () => {
    expect(qualityFromBenchmark(null)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { ambienceOpacity, softDotPixels, wrapAround } from '../ambience';

describe('T-RND: ambience', () => {
  it('keeps a value within the box around the center', () => {
    expect(wrapAround(0, 0, 100)).toBe(0);
    expect(wrapAround(49, 0, 100)).toBe(49);
    expect(wrapAround(51, 0, 100)).toBe(-49);
    expect(wrapAround(-51, 0, 100)).toBe(49);
    expect(wrapAround(1051, 1000, 100)).toBe(951);
    expect(wrapAround(-500, 1000, 100)).toBe(1000);
  });

  it('draws a particle as a soft round dot, not a square', () => {
    const size = 16;
    const pixels = softDotPixels(size);
    const alphaAt = (x: number, y: number) => pixels[(y * size + x) * 4 + 3]!;
    expect(pixels).toHaveLength(size * size * 4);
    expect(alphaAt(8, 8)).toBeGreaterThan(200);
    expect(alphaAt(0, 0)).toBe(0);
    expect(alphaAt(15, 15)).toBe(0);
    expect(alphaAt(12, 8)).toBeLessThan(alphaAt(10, 8));
  });

  it('shows the particles only as the terrain appears', () => {
    expect(ambienceOpacity(0, 0.5)).toBe(0);
    expect(ambienceOpacity(0.5, 0.8)).toBeCloseTo(0.4);
    expect(ambienceOpacity(1, 0.8)).toBeCloseTo(0.8);
  });
});

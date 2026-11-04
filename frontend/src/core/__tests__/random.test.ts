// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { nextRandom, randomBetween } from '../random';

function sequence(seed: number, count: number): number[] {
  const values: number[] = [];
  const rng = { state: seed };
  for (let i = 0; i < count; i++) values.push(nextRandom(rng));
  return values;
}

describe('seeded generator', () => {
  it('gives the same sequence for the same seed', () => {
    expect(sequence(42, 20)).toEqual(sequence(42, 20));
  });

  it('gives a different sequence for a different seed', () => {
    expect(sequence(42, 20)).not.toEqual(sequence(43, 20));
  });

  it('stays between 0 and 1', () => {
    for (const value of sequence(7, 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('keeps its whole state in a number', () => {
    const rng = { state: 5 };
    nextRandom(rng);
    const copy = { state: rng.state };
    expect(nextRandom(copy)).toBe(nextRandom(rng));
  });

  it('matches mulberry32', () => {
    // First value of the POC's mulberry32 with seed 1.
    expect(sequence(1, 1)[0]).toBeCloseTo(0.6270739405881613, 12);
  });

  it('scales to a range', () => {
    const rng = { state: 9 };
    for (let i = 0; i < 200; i++) {
      const value = randomBetween(rng, -3, 5);
      expect(value).toBeGreaterThanOrEqual(-3);
      expect(value).toBeLessThan(5);
    }
  });
});

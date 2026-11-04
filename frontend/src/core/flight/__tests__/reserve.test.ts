// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { escapeReserve } from '../reserve';

describe('T-FLT: escape reserve', () => {
  it('is the fuel of a full-thrust climb to the escape altitude, with drag', () => {
    // Worked by hand for gravity 1: about 11.6 s at full thrust, at 2 units per second.
    expect(escapeReserve(1, C)).toBeGreaterThan(20);
    expect(escapeReserve(1, C)).toBeLessThan(26);
  });

  it('grows with gravity', () => {
    expect(escapeReserve(1.6, C)).toBeGreaterThan(escapeReserve(1, C));
    expect(escapeReserve(1, C)).toBeGreaterThan(escapeReserve(0.5, C));
  });

  it('is infinite when thrust cannot beat gravity', () => {
    expect(escapeReserve(10, C)).toBe(Number.POSITIVE_INFINITY);
  });
});

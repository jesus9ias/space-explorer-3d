// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { localDate } from '../local-date';

describe('localDate', () => {
  it('writes the local day as year, month and day', () => {
    expect(localDate(new Date(2026, 10, 5, 23, 59))).toBe('2026-11-05');
  });

  it('pads the month and the day', () => {
    expect(localDate(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
});

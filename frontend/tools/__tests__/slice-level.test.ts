// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SLICE_LEVEL } from '../../src/content/slice-level';
import { playMission } from '../reference-pilot';

describe('vertical slice level', () => {
  it('is Verdania, with one mineral of each kind of site', () => {
    expect(SLICE_LEVEL.name).toBe('Verdania');
    expect(new Set(SLICE_LEVEL.minerals.map((mineral) => mineral.type))).toEqual(
      new Set(['surface', 'underwater', 'buried']),
    );
  });

  it.each([1, 2, 3])('can be completed by the pilot on orbit seed %i', (orbitSeed) => {
    expect(playMission(SLICE_LEVEL, { orbitSeed }).state.phase).toBe('COMPLETE');
  });
});

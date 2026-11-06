// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readDebugOptions } from '../debug';

describe('T-CINEMA: opening a cinematic in development', () => {
  it.each(['intro', 'outro'] as const)('reads ?cinematic=%s', (cinematic) => {
    expect(readDebugOptions(`?cinematic=${cinematic}`).cinematic).toBe(cinematic);
  });

  it('ignores anything else', () => {
    expect(readDebugOptions('?cinematic=other').cinematic).toBeUndefined();
    expect(readDebugOptions('').cinematic).toBeUndefined();
  });
});

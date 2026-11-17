// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readDebugOptions } from '../debug';

describe('T-CINEMA: opening the final ending in development', () => {
  it('reads ?cinematic=final', () => {
    expect(readDebugOptions('?cinematic=final').cinematic).toBe('final');
  });
});

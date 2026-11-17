// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CINEMATIC_WAITS_FOR_ALL } from '../cinematics';

describe('T-CINEMA: how the sets of a cinematic load (spec 8)', () => {
  it('shows the intro’s title as soon as its own set is built', () => {
    expect(CINEMATIC_WAITS_FOR_ALL.intro).toBe(false);
  });

  it('builds every set of an ending before its clock starts', () => {
    expect(CINEMATIC_WAITS_FOR_ALL.outro).toBe(true);
    expect(CINEMATIC_WAITS_FOR_ALL.final).toBe(true);
  });
});

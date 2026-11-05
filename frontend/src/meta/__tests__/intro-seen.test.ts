// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { markIntroSeen, resetProgress } from '../progress';
import { createNewSave } from '../save';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

describe('T-INTRO: seen flag rules', () => {
  it('is not seen on a new save', () => {
    expect(fresh().introSeen).toBe(false);
  });

  it('marks it as seen', () => {
    expect(markIntroSeen(fresh()).introSeen).toBe(true);
  });

  it('changes nothing when it was already seen, so that nothing is written', () => {
    const seen = markIntroSeen(fresh());
    expect(markIntroSeen(seen)).toBe(seen);
  });

  it('survives a reset of progress', () => {
    expect(resetProgress(markIntroSeen(fresh())).introSeen).toBe(true);
  });
});

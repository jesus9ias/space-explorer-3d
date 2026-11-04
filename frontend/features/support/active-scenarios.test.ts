// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../active-scenarios.json';
import { activeIds, buildTagExpression, findMissingIds } from './active-scenarios';

describe('T-TEST: active scenarios', () => {
  it('lists the IDs of all stages', () => {
    expect(activeIds({ '0': ['SET-02'], '1': ['ORB-01', 'ORB-02'] })).toEqual([
      'SET-02',
      'ORB-01',
      'ORB-02',
    ]);
  });

  it('builds a tag filter for one runner', () => {
    expect(buildTagExpression('sim', { '0': ['SET-02', 'SET-04'] })).toBe(
      '@sim and (@SET-02 or @SET-04)',
    );
    expect(buildTagExpression('ui', { '0': ['SET-02'] })).toBe('@ui and (@SET-02)');
  });

  it('matches nothing when no scenario is active', () => {
    expect(buildTagExpression('sim', {})).toBe('@sim and @no-active-scenarios');
  });

  it('reports active IDs that no feature file defines', () => {
    expect(
      findMissingIds({ '0': ['SET-02', 'XXX-99'] }, ['  @sim @SET-02\n  Scenario: A']),
    ).toEqual(['XXX-99']);
  });

  it('activates only scenarios that exist in the real feature files', () => {
    const dir = join(process.cwd(), 'features');
    const features = readdirSync(dir)
      .filter((file) => file.endsWith('.feature'))
      .map((file) => readFileSync(join(dir, file), 'utf8'));
    expect(findMissingIds(manifest, features)).toEqual([]);
  });

  it('activates the Stage 0 scenarios', () => {
    expect(activeIds(manifest)).toEqual(expect.arrayContaining(['SET-02', 'SET-04']));
  });
});

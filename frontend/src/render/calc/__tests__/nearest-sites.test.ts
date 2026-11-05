// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { nearestSites } from '../nearest-sites';

const site = (id: string, x: number, z: number) => ({ id, x, z });

describe('T-RENDER: nearestSites', () => {
  it('picks the nearest sites, nearest first', () => {
    const sites = [site('far', 100, 0), site('near', 5, 0), site('middle', 0, 30)];
    expect(nearestSites(sites, 0, 0, 2).map((found) => found.id)).toEqual(['near', 'middle']);
  });

  it('measures from the point it is given', () => {
    const sites = [site('a', 0, 0), site('b', 100, 0)];
    expect(nearestSites(sites, 90, 0, 1).map((found) => found.id)).toEqual(['b']);
  });

  it('returns what there is when there are fewer than asked', () => {
    expect(nearestSites([site('a', 0, 0)], 0, 0, 2)).toHaveLength(1);
    expect(nearestSites([], 0, 0, 2)).toEqual([]);
  });

  it('does not change its input', () => {
    const sites = [site('far', 100, 0), site('near', 5, 0)];
    nearestSites(sites, 0, 0, 1);
    expect(sites.map((found) => found.id)).toEqual(['far', 'near']);
  });
});

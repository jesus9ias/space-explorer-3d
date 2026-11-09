// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { levelsOfRegion } from '../levels';
import { checkSites } from '../../../tools/check-sites';
import { seaHeight, groundY } from '../../core/terrain/terrain';
import { levelSchema } from '../schema';

/** Spec 18.9: carried minerals, then aliens as sentinels / drones / carriers / interceptors. */
const TABLE: Record<string, [number, [number, number, number, number], string]> = {
  umbra: [1, [2, 0, 1, 0], 'power_cell'],
  pyra: [1, [3, 1, 1, 0], 'power_cell'],
  nimbara: [1, [3, 1, 1, 1], 'disruptor_shard'],
  thalassa: [1, [2, 2, 1, 1], 'power_cell'],
  vitriola: [1, [3, 2, 1, 1], 'power_cell'],
  fulgora: [2, [3, 2, 2, 2], 'disruptor_shard'],
  glaciem: [1, [3, 2, 1, 2], 'power_cell'],
  spectra: [2, [4, 2, 2, 2], 'prism_lens'],
  tempestas: [2, [4, 3, 2, 2], 'disruptor_shard'],
  scoria: [2, [4, 3, 2, 3], 'power_cell'],
  mordrax: [2, [5, 3, 2, 3], 'power_cell'],
  xaugor: [2, [5, 3, 2, 3], ''],
};

const GUARD_RADIUS = 15;

describe('T-CON: the Xaugork of each planet (spec 18.9)', () => {
  it.each(Object.entries(TABLE))('%s has its carried minerals and aliens', (slug, row) => {
    const [carried, [sentinels, drones, carriers, interceptors], relic] = row;
    const level = levelsOfRegion(2).find((candidate) => candidate.slug === slug)!;
    const aliens = level.aliens ?? [];
    const count = (kind: string) => aliens.filter((each) => each.kind === kind).length;
    expect(level.minerals.filter((site) => site.type === 'carried')).toHaveLength(carried);
    expect([count('sentinel'), count('drone'), count('carrier'), count('interceptor')]).toEqual([
      sentinels,
      drones,
      carriers,
      interceptors,
    ]);
    const relics = aliens.flatMap((each) => (each.drop && 'relic' in each.drop ? [each.drop] : []));
    expect(relics).toEqual(relic ? [{ relic }] : []);
  });

  it('keeps Region I free of aliens', () => {
    for (const level of levelsOfRegion(1)) expect(level.aliens ?? []).toEqual([]);
  });

  it('gives every alien a unique id', () => {
    const ids = levelsOfRegion(2).flatMap((level) => (level.aliens ?? []).map((each) => each.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps each guard within reach of the site it guards, and on dry ground', () => {
    for (const level of levelsOfRegion(2)) {
      const seaY = seaHeight(level);
      for (const guard of level.aliens ?? []) {
        if (guard.kind === 'interceptor') continue;
        if (guard.kind !== 'drone')
          expect(groundY(level, [], guard.x, guard.z)).toBeGreaterThan(seaY + 1);
        if (!guard.guards) continue;
        const site = level.minerals.find((mineral) => mineral.id === guard.guards)!;
        expect(Math.hypot(site.x - guard.x, site.z - guard.z)).toBeLessThanOrEqual(GUARD_RADIUS);
      }
    }
  });

  it('keeps interceptors over the descent, between 150 and 550 m', () => {
    for (const level of levelsOfRegion(2)) {
      for (const each of (level.aliens ?? []).filter((one) => one.kind === 'interceptor')) {
        expect(each.y).toBeGreaterThanOrEqual(150);
        expect(each.y).toBeLessThanOrEqual(550);
        expect(Math.hypot(each.x, each.z)).toBeLessThanOrEqual(60);
      }
    }
  });

  it('keeps every relic post apart from the sites, like a site (spec 6.1)', () => {
    for (const level of levelsOfRegion(2)) {
      const posts = (level.aliens ?? [])
        .filter((each) => each.drop && 'relic' in each.drop)
        .map((each) => ({ type: 'surface' as const, x: each.x, z: each.z }));
      expect(checkSites(level, [...level.minerals, ...level.items, ...posts])).toEqual([]);
    }
  });

  it('passes the schema', () => {
    for (const level of levelsOfRegion(2)) expect(levelSchema.safeParse(level).success).toBe(true);
  });
});

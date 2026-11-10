// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { LEVELS, levelsOfRegion } from '../levels';
import { moduleById, MODULES, originOfModule } from '../modules';

/** The table of spec 18.7, with the site type that its Requires column gives (spec 7.3). */
const TABLE = [
  ['umbra', 'fuel_tank_3', 'fuel', [], 'surface'],
  ['pyra', 'deflector', 'shield', [], 'surface'],
  ['nimbara', 'storm_sensor', 'flight', ['laser'], 'buried'],
  ['thalassa', 'battery_3', 'battery', ['turbines'], 'underwater'],
  ['vitriola', 'targeting', 'laser', [], 'surface'],
  ['fulgora', 'insulated_engines', 'flight', ['laser'], 'buried'],
  ['glaciem', 'hull_plating_2', 'hull', ['turbines'], 'underwater'],
  ['spectra', 'laser_cap_2', 'laser', [], 'surface'],
] as const;

const SITE_SPACING = 35;

describe('T-CON: the modules of Region II (spec 18.7)', () => {
  it('follows the 12 modules of Region I with the 8 new ones, in the order of the table', () => {
    expect(MODULES.slice(12).map((module) => module.id)).toEqual(TABLE.map((row) => row[1]));
  });

  it.each(TABLE)('%s holds %s, of the %s family', (slug, moduleId, family, requires, type) => {
    expect(moduleById(moduleId).family).toBe(family);
    const item = LEVELS.find((level) => level.slug === slug)!.items.find(
      (candidate) => candidate.moduleId === moduleId,
    );
    expect(item).toMatchObject({ id: `${slug}.${moduleId}`, requires: [...requires], type });
    expect(originOfModule(moduleId)?.slug).toBe(slug);
  });

  it('leaves levels 21 to 24 with no module', () => {
    for (const level of levelsOfRegion(2).filter((candidate) => candidate.id >= 21)) {
      expect(level.items, level.name).toEqual([]);
    }
  });

  it('keeps each item 35 m from every alien on the ground', () => {
    for (const level of levelsOfRegion(2)) {
      for (const item of level.items) {
        for (const alien of level.aliens ?? []) {
          if (alien.kind === 'interceptor') continue;
          const apart = Math.hypot(item.x - alien.x, item.z - alien.z);
          expect(apart, `${item.id} and ${alien.id}`).toBeGreaterThanOrEqual(SITE_SPACING);
        }
      }
    }
  });

  it.each([
    ['en', en],
    ['es', es],
  ])('names and explains every new module in %s', (_language, catalog) => {
    const text = (catalog as unknown as { module: Record<string, Record<string, string>> }).module;
    for (const [, id] of TABLE) {
      expect(text[id]?.name?.length, id).toBeGreaterThan(2);
      expect(text[id]?.effect?.length, id).toBeGreaterThan(2);
    }
  });

  it('names the modules as the table does', () => {
    const names = (en as unknown as { module: Record<string, { name: string }> }).module;
    expect(names.fuel_tank_3?.name).toBe('Aux Fuel Tank Mk III');
    expect(names.deflector?.name).toBe('Deflector');
    expect(names.storm_sensor?.name).toBe('Storm Sensor');
    expect(names.battery_3?.name).toBe('Battery Cell Mk III');
    expect(names.targeting?.name).toBe('Targeting Computer');
    expect(names.insulated_engines?.name).toBe('Insulated Engines');
    expect(names.hull_plating_2?.name).toBe('Hull Plating Mk II');
    expect(names.laser_cap_2?.name).toBe('Laser Capacitor Mk II');
  });
});

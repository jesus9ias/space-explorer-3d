// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { LEVELS } from '../levels';
import { MINERALS, mineralByKind } from '../minerals';
import { MODULES, moduleById, originOfModule } from '../modules';

describe('T-CON: module catalog (spec 7.3)', () => {
  it('has the 12 modules of Region I and the 8 of Region II', () => {
    expect(MODULES.map((module) => module.id)).toEqual([
      'fuel_tank_1',
      'fuel_tank_2',
      'battery_1',
      'battery_2',
      'laser_cap',
      'radar_array',
      'prospector',
      'hull_plating',
      'shield_1',
      'shield_2',
      'gyro',
      'shocks',
      'fuel_tank_3',
      'deflector',
      'storm_sensor',
      'battery_3',
      'targeting',
      'insulated_engines',
      'hull_plating_2',
      'laser_cap_2',
    ]);
  });

  it('gives each module a family', () => {
    expect(moduleById('fuel_tank_1').family).toBe('fuel');
    expect(moduleById('prospector').family).toBe('radar');
    expect(moduleById('shocks').family).toBe('flight');
  });

  it.each([
    ['en', en],
    ['es', es],
  ])('names and explains every module in %s', (_language, catalog) => {
    const text = (catalog as unknown as { module: Record<string, Record<string, string>> }).module;
    for (const { id } of MODULES) {
      expect(text[id]?.name?.length).toBeGreaterThan(2);
      expect(text[id]?.effect?.length).toBeGreaterThan(2);
    }
  });

  it('knows where each module is found', () => {
    expect(originOfModule('fuel_tank_1')?.name).toBe('Verdania');
    expect(originOfModule('laser_cap')?.name).toBe('Verdania');
    expect(originOfModule('prospector')?.name).toBe('Ferrox');
  });
});

describe('T-CON: item placement (spec 7.3)', () => {
  const TABLE = [
    ['verdania', 'fuel_tank_1', [], 'surface'],
    ['verdania', 'laser_cap', ['laser'], 'buried'],
    ['ferrum', 'hull_plating', [], 'surface'],
    ['glacius', 'battery_1', ['turbines'], 'underwater'],
    ['aridus', 'radar_array', ['laser'], 'buried'],
    ['caldera', 'shocks', [], 'surface'],
    ['maris', 'fuel_tank_2', ['turbines'], 'underwater'],
    ['cavus', 'shield_1', ['laser'], 'buried'],
    ['toxina', 'battery_2', ['turbines'], 'underwater'],
    ['crystalis', 'gyro', [], 'surface'],
    ['procella', 'shield_2', [], 'surface'],
    ['ferrox', 'prospector', ['laser'], 'buried'],
  ] as const;

  it.each(TABLE)('%s holds %s', (slug, moduleId, requires, type) => {
    const item = LEVELS.find((level) => level.slug === slug)!.items.find(
      (candidate) => candidate.moduleId === moduleId,
    );
    expect(item).toMatchObject({ id: `${slug}.${moduleId}`, requires: [...requires], type });
  });

  it('leaves Terminus with no item', () => {
    expect(LEVELS[11]?.items).toEqual([]);
  });
});

describe('T-CON: mineral catalog (spec 7.10)', () => {
  it('has one kind per planet, in the same order', () => {
    expect(MINERALS.map((mineral) => mineral.kind)).toEqual(
      LEVELS.map((level) => level.minerals[0]!.mineralKind),
    );
    expect(MINERALS.map((mineral) => mineral.levelId)).toEqual(LEVELS.map((level) => level.id));
  });

  it('never repeats a shape or a color', () => {
    expect(new Set(MINERALS.map((mineral) => mineral.shape)).size).toBe(24);
    expect(new Set(MINERALS.map((mineral) => mineral.color)).size).toBe(24);
  });

  it('uses the colors of the table', () => {
    expect(mineralByKind('verdanite').color).toBe('#4DE07A');
    expect(mineralByKind('terminite').color).toBe('#F3F0FF');
  });

  it.each([
    ['en', en],
    ['es', es],
  ])('names every kind and gives it a lore line in %s', (_language, catalog) => {
    const text = (catalog as unknown as { mineral: Record<string, Record<string, string>> })
      .mineral;
    for (const { kind } of MINERALS) {
      expect(text[kind]?.name?.length).toBeGreaterThan(2);
      expect(text[kind]?.lore?.length).toBeGreaterThan(10);
    }
  });
});

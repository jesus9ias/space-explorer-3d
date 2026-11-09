// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createNewSave } from '../../../meta/save';
import { parseSave } from '../save-io';

const defaults = () => createNewSave({ language: 'en', theme: 'dark' });
const parse = (value: unknown) => parseSave(JSON.stringify(value), defaults());

describe('T-SAVE: the frontier section (spec 18.12)', () => {
  it('starts empty in a new save', () => {
    expect(defaults().frontier).toEqual({
      relics: [],
      wormholeKey: false,
      aliensDestroyed: 0,
      transmissionsSeen: [],
    });
  });

  it('fills in a missing frontier quietly, keeping the loadout', () => {
    const { frontier: _frontier, ...old } = {
      ...defaults(),
      loadout: ['gyro', 'shocks', 'fuel_tank_1'],
    };
    const { save, warnings } = parse(old);
    expect(warnings).toEqual([]);
    expect(save.frontier).toEqual(defaults().frontier);
    expect(save.loadout).toEqual(['gyro', 'shocks', 'fuel_tank_1']);
  });

  it('keeps a valid frontier', () => {
    const frontier = {
      relics: ['umbra.power_cell'],
      wormholeKey: true,
      aliensDestroyed: 12,
      transmissionsSeen: [13],
    };
    const { save, warnings } = parse({ ...defaults(), frontier });
    expect(warnings).toEqual([]);
    expect(save.frontier).toEqual(frontier);
  });

  it('resets a tampered frontier and warns', () => {
    const { save, warnings } = parse({
      ...defaults(),
      frontier: { relics: [], wormholeKey: 'yes', aliensDestroyed: -1, transmissionsSeen: [] },
    });
    expect(warnings).toEqual(['frontier']);
    expect(save.frontier).toEqual(defaults().frontier);
  });

  it('accepts up to 5 modules in the loadout', () => {
    const loadout = ['gyro', 'shocks', 'fuel_tank_1', 'fuel_tank_2', 'hull_plating'];
    expect(parse({ ...defaults(), loadout }).save.loadout).toEqual(loadout);
  });

  it('accepts records and runs of Region II levels', () => {
    const levels = { 24: { completions: 1, bestScore: 4000, bestTime: 300, stars: 1 } };
    expect(parse({ ...defaults(), levels }).warnings).toEqual([]);
  });
});

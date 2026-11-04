// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { levelById, LEVELS } from '../../../content/levels';
import { CONSTANTS } from '../../../core/constants';
import { createNewSave, type Save } from '../../../meta/save';
import { itemHint, levelCards, dossierView } from '../levels';
import { loadoutView, resourcesWithLoadout, storageView } from '../storage';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });
const owning = (...modules: Save['storage']['modules']): Save => ({
  ...fresh(),
  storage: { minerals: {}, modules, itemsCollected: [] },
});

describe('T-VM: storageView', () => {
  it('lists every mineral kind, unknown until recovered', () => {
    const { minerals } = storageView(fresh());
    expect(minerals).toHaveLength(12);
    expect(minerals[0]).toEqual({
      kind: 'verdanite',
      planet: 'Verdania',
      found: false,
      count: 0,
    });
  });

  it('shows the total of a recovered kind', () => {
    const save = { ...fresh(), storage: { ...fresh().storage, minerals: { verdanite: 6 } } };
    expect(storageView(save).minerals[0]).toMatchObject({ found: true, count: 6 });
  });

  it('lists every module, unknown until found', () => {
    const { modules } = storageView(owning('fuel_tank_1'));
    expect(modules).toHaveLength(12);
    expect(modules[0]).toEqual({
      id: 'fuel_tank_1',
      found: true,
      planet: 'Verdania',
      equipped: false,
    });
    expect(modules[1]).toMatchObject({ id: 'fuel_tank_2', found: false });
  });

  it('hides the origin of a module not found yet', () => {
    expect(storageView(fresh()).modules[0]?.planet).toBe(null);
  });

  it('marks what is equipped', () => {
    const save = { ...owning('gyro'), loadout: ['gyro' as const] };
    expect(storageView(save).modules.find((module) => module.id === 'gyro')?.equipped).toBe(true);
  });
});

describe('T-VM: loadoutView', () => {
  const aridus = levelById(4); // recommends gyro, and has no tools

  it('lists only owned modules', () => {
    const view = loadoutView(owning('gyro', 'shocks'), aridus, []);
    expect(view.modules.map((module) => module.id)).toEqual(['gyro', 'shocks']);
  });

  it('explains modules to someone who has none', () => {
    expect(loadoutView(fresh(), aridus, []).isEmpty).toBe(true);
    expect(loadoutView(owning('gyro'), aridus, []).isEmpty).toBe(false);
  });

  it('marks recommended modules', () => {
    const { modules } = loadoutView(owning('gyro', 'shocks'), aridus, []);
    expect(modules.map((module) => module.recommended)).toEqual([true, false]);
  });

  it('marks modules with no effect on this mission', () => {
    const { modules } = loadoutView(owning('battery_1', 'laser_cap', 'gyro'), aridus, []);
    expect(modules.map((module) => module.noEffect)).toEqual([true, true, false]);
  });

  it('gives a battery module an effect once its tool is available', () => {
    const save = { ...owning('battery_1'), tools: ['turbines' as const] };
    expect(loadoutView(save, aridus, ['turbines']).modules[0]?.noEffect).toBe(false);
  });

  it('counts the slots and stops adding when they are full', () => {
    const view = loadoutView(owning('gyro', 'shocks', 'hull_plating', 'shield_1'), aridus, [
      'gyro',
      'shocks',
      'hull_plating',
    ]);
    expect(view).toMatchObject({ used: 3, slots: 3 });
    expect(view.modules.map((module) => module.canToggle)).toEqual([true, true, true, false]);
  });

  it('ignores equipped modules that are no longer owned', () => {
    const view = loadoutView(fresh(), aridus, ['gyro']);
    expect(view.used).toBe(0);
  });
});

describe('T-VM: resourcesWithLoadout', () => {
  it('shows the resources with the loadout applied', () => {
    const view = resourcesWithLoadout(levelById(1), ['fuel_tank_1', 'hull_plating'], [], CONSTANTS);
    expect(view).toMatchObject({ fuel: 75, hp: 4 });
  });
});

describe('T-VM: itemHint', () => {
  const verdania = levelById(1);

  it('marks a level that still holds an unclaimed item', () => {
    expect(itemHint(fresh(), verdania)).toBe('item');
  });

  it('says so when a new tool can reach something', () => {
    const save = { ...fresh(), tools: ['laser' as const] };
    expect(itemHint(save, verdania)).toBe('new-tool');
  });

  it('marks nothing once every item is claimed', () => {
    const save = {
      ...fresh(),
      storage: {
        ...fresh().storage,
        itemsCollected: ['verdania.fuel_tank_1', 'verdania.laser_cap'],
      },
    };
    expect(itemHint(save, verdania)).toBe(null);
  });

  it('marks nothing on a level with no items', () => {
    expect(itemHint(fresh(), levelById(12))).toBe(null);
  });

  it('does not call a tool new on the level that provides it', () => {
    const save = { ...fresh(), tools: ['turbines' as const, 'laser' as const] };
    expect(itemHint(save, levelById(3))).toBe('item');
  });

  it('never appears on a locked card', () => {
    const cards = levelCards(fresh());
    expect(cards[0]?.hint).toBe('item');
    expect(cards[1]?.hint).toBe(null);
  });
});

describe('T-VM: dossierView found counts', () => {
  it('shows minerals found and items found as n / total', () => {
    const save = {
      ...fresh(),
      levels: { 1: { completions: 1, bestScore: 0, bestTime: 0, stars: 0 } },
      storage: {
        minerals: { verdanite: 4 },
        modules: ['fuel_tank_1' as const],
        itemsCollected: ['verdania.fuel_tank_1'],
      },
    };
    expect(dossierView(save, 1).results).toMatchObject({
      mineralsFound: 4,
      itemsFound: 1,
      itemsTotal: LEVELS[0]!.items.length,
    });
  });
});

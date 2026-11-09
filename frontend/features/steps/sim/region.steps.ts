import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { levelById } from '../../../src/content/levels';
import type { ModuleId } from '../../../src/content/types';
import type { MissionParams } from '../../../src/core/mission/params';
import { applyLoadout } from '../../../src/meta/loadout';
import { createNewSave, type Save } from '../../../src/meta/save';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

/** Six modules whose effects can each be seen apart (spec 18.1, REG-05). */
const SIX_MODULES: ModuleId[] = [
  'fuel_tank_1',
  'fuel_tank_2',
  'hull_plating',
  'shield_1',
  'shield_2',
  'shocks',
];

let loadoutParams: MissionParams | undefined;

// REG-01

Given('a save where level 12 has never been completed', function (this: SimWorld) {
  const save = newSave();
  this.save = {
    ...save,
    levels: Object.fromEntries(
      Array.from({ length: 11 }, (_, i) => [
        i + 1,
        { completions: 1, bestScore: 0, bestTime: 0, stars: 0 },
      ]),
    ),
  };
});

// REG-05

Given('storage holds {int} modules, all equipped in order', function (this: SimWorld, n: number) {
  assert.equal(n, SIX_MODULES.length);
  const save = newSave();
  this.save = {
    ...save,
    storage: { ...save.storage, modules: [...SIX_MODULES] },
    loadout: [...SIX_MODULES],
  };
});

When('a mission starts on level {int}', function (this: SimWorld, id: number) {
  loadoutParams = applyLoadout(levelById(id), this.save!.loadout, ['turbines', 'laser'], C);
});

Then('the first {int} modules apply', function (slots: number) {
  const params = loadoutParams!;
  const fuelOf = (modules: ModuleId[]) =>
    (modules.includes('fuel_tank_1') ? 15 : 0) + (modules.includes('fuel_tank_2') ? 25 : 0);
  const applied = SIX_MODULES.slice(0, slots);
  assert.equal(params.fuel - params.level.fuel, fuelOf(applied));
  assert.equal(params.hp, C.START_HP + 1);
  assert.equal(
    params.shieldCharges,
    (applied.includes('shield_1') ? 1 : 0) + (applied.includes('shield_2') ? 2 : 0),
  );
  // The sixth module never fits.
  assert.equal(params.safeImpact, C.SAFE_IMPACT);
});

// REG-09

Given(
  'a save with no frontier section and {int} modules in the loadout',
  function (this: SimWorld, n: number) {
    const modules = SIX_MODULES.slice(0, n);
    const { frontier: _frontier, ...old } = {
      ...newSave(),
      storage: { ...newSave().storage, modules },
      loadout: modules,
    } as Save & { frontier?: unknown };
    this.saveText = JSON.stringify(old);
  },
);

Then(
  'it has no relics, no key and no aliens destroyed, with no warning',
  function (this: SimWorld) {
    assert.deepEqual(this.saveWarnings, []);
    assert.deepEqual(this.save!.frontier.relics, []);
    assert.equal(this.save!.frontier.wormholeKey, false);
    assert.equal(this.save!.frontier.aliensDestroyed, 0);
  },
);

Then('the loadout is unchanged', function (this: SimWorld) {
  assert.deepEqual(this.save!.loadout, SIX_MODULES.slice(0, 3));
});

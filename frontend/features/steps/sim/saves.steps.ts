import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { parseSave, serializeSave } from '../../../src/app/persistence/save-io';
import { commitMission, isLevelUnlocked } from '../../../src/meta/progress';
import { createNewSave, type Save } from '../../../src/meta/save';
import type { SimWorld } from './world';

const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

// Level selection

Given('a new save', function (this: SimWorld) {
  this.save = newSave();
});

Given('a save where level {int} is locked', function (this: SimWorld, id: number) {
  this.save = newSave();
  assert.equal(isLevelUnlocked(this.save, id), false);
});

Then('level {int} is unlocked', function (this: SimWorld, id: number) {
  assert.equal(isLevelUnlocked(this.save!, id), true);
});

Then('level {int} is locked', function (this: SimWorld, id: number) {
  assert.equal(isLevelUnlocked(this.save!, id), false);
});

Then('level {int} is still locked', function (this: SimWorld, id: number) {
  assert.equal(isLevelUnlocked(this.save!, id), false);
});

When('level {int} is completed', function (this: SimWorld, id: number) {
  this.save = commitMission(this.save!, id, 'COMPLETE');
});

When(
  'a mission on level {int} ends in {word}',
  function (this: SimWorld, id: number, ending: string) {
    this.save = commitMission(this.save!, id, ending as 'FAILED' | 'ABORTED');
  },
);

// Saves

const loaded = (world: SimWorld, text: string) => {
  const { save, warnings } = parseSave(text, newSave());
  world.save = save;
  world.saveWarnings = warnings;
};

Given('a save that is not valid JSON', function (this: SimWorld) {
  this.saveText = '{ not json';
});

Given('a save with valid levels and an invalid storage section', function (this: SimWorld) {
  const levels = { 1: { completions: 1, bestScore: 2000, bestTime: 120, stars: 1 } };
  this.saveText = JSON.stringify({ ...newSave(), levels, storage: 'broken' });
});

Given('a save of a previous version', function (this: SimWorld) {
  const { version: _version, ...old } = {
    ...newSave(),
    levels: { 1: { completions: 1, bestScore: 2000, bestTime: 120, stars: 1 } },
  } as Save & { version?: number };
  this.saveText = JSON.stringify(old);
});

When('it is loaded', function (this: SimWorld) {
  loaded(this, this.saveText!);
});

Then('a new save is used', function (this: SimWorld) {
  assert.deepEqual(this.save, newSave());
});

Then('a warning is reported', function (this: SimWorld) {
  assert.ok(this.saveWarnings!.length > 0);
});

Then('the levels are kept', function (this: SimWorld) {
  assert.equal(this.save!.levels[1]?.bestScore, 2000);
});

Then('storage is reset', function (this: SimWorld) {
  assert.deepEqual(this.save!.storage, newSave().storage);
});

Then('it is migrated to the current version with its progress', function (this: SimWorld) {
  assert.equal(this.save!.version, 1);
  assert.equal(this.save!.levels[1]?.completions, 1);
  assert.equal(JSON.parse(serializeSave(this.save!)).version, 1);
});

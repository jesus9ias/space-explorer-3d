import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { LEVELS } from '../../../src/content/levels';
import { CONSTANTS } from '../../../src/core/constants';
import { balanceIssues, measureLevel } from '../../../tools/balance';
import { playMission } from '../../../tools/reference-pilot';
import type { SimWorld } from './world';

// These two use the real constants, on purpose (spec 3.6).
const SEEDS = 20;
const SLOW = { timeout: 180000 };

Given('the reference pilot with an empty loadout', function () {
  // The pilot always plays with no modules.
});

When('it plays each of the {int} levels', function (this: SimWorld, count: number) {
  assert.equal(LEVELS.length, count);
  this.pilotPhases = LEVELS.map((level) => playMission(level, { orbitSeed: 1 }).state.phase);
});

Then('it completes all of them', function (this: SimWorld) {
  assert.deepEqual(
    this.pilotPhases,
    LEVELS.map(() => 'COMPLETE'),
  );
});

Then('it meets every rule in section 6.4', SLOW, function () {
  const issues = LEVELS.flatMap((level) =>
    balanceIssues(measureLevel(level, SEEDS), level, CONSTANTS),
  );
  assert.deepEqual(issues, []);
});

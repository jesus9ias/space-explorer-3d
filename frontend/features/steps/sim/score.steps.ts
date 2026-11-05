import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import type { SaveStorage } from '../../../src/app/persistence/save-storage';
import { createSaveStorage } from '../../../src/app/persistence/save-storage';
import { createSaveStore } from '../../../src/app/save-store';
import { EMPTY_RUN_STATS, recordExplosion, type RunStats } from '../../../src/meta/achievements';
import { commitMission } from '../../../src/meta/progress';
import { createNewSave, type Save, type TopRun } from '../../../src/meta/save';
import {
  campaignTotal,
  recordRun,
  scoreBreakdown,
  starsFor,
  type RunResult,
} from '../../../src/meta/score';
import type { SimWorld } from './world';

interface ScoreWorld extends SimWorld {
  run?: RunResult;
  savedBefore?: Save;
  writes?: string[];
}

const newSave = () => createNewSave({ language: 'en', theme: 'dark' });
const DATE = '2026-11-05';
const TANK = { id: 'verdania.fuel_tank_1', moduleId: 'fuel_tank_1' as const };

const baseRun: RunResult = {
  requiredMinerals: 2,
  itemsInCargo: 1,
  fuelLeftPercent: 40,
  hpLeft: 3,
  hpLost: 0,
  parTime: 180,
  time: 150,
};

// Score

Given(
  'a completed mission with {int} minerals, {int} item, {int} percent fuel, {int} HP, {int} seconds and a par of {int}',
  function (
    this: ScoreWorld,
    requiredMinerals: number,
    itemsInCargo: number,
    fuelLeftPercent: number,
    hpLeft: number,
    time: number,
    parTime: number,
  ) {
    this.run = {
      ...baseRun,
      requiredMinerals,
      itemsInCargo,
      fuelLeftPercent,
      hpLeft,
      time,
      parTime,
    };
  },
);

Then('the score is {int}', function (this: ScoreWorld, score: number) {
  assert.equal(scoreBreakdown(this.run!).total, score);
});

Given(
  'a completed mission finished {int} seconds over par',
  function (this: ScoreWorld, s: number) {
    this.run = { ...baseRun, time: baseRun.parTime + s };
  },
);

Then('the time bonus is {int}', function (this: ScoreWorld, bonus: number) {
  assert.equal(scoreBreakdown(this.run!).time, bonus);
});

Given(
  'a completed mission {word} par with {int} HP lost',
  function (this: ScoreWorld, side: string, hpLost: number) {
    const time = side === 'over' ? baseRun.parTime + 1 : baseRun.parTime - 1;
    this.run = { ...baseRun, time, hpLost };
  },
);

Then('it earns {int} stars', function (this: ScoreWorld, stars: number) {
  assert.equal(starsFor(this.run!), stars);
});

Given(
  'a level with a best score of {int} and a best time of {int} seconds',
  function (this: ScoreWorld, bestScore: number, bestTime: number) {
    this.save = {
      ...newSave(),
      levels: { 1: { completions: 1, bestScore, bestTime, stars: 1 } },
    };
  },
);

When(
  'a run completes with a score of {int} and a time of {int} seconds',
  function (this: ScoreWorld, score: number, time: number) {
    this.save = recordRun(this.save!, 1, { score, time, stars: 1, date: DATE });
  },
);

Then('the best score is {int}', function (this: ScoreWorld, score: number) {
  assert.equal(this.save!.levels[1]?.bestScore, score);
});

Then('the best time is {int} seconds', function (this: ScoreWorld, time: number) {
  assert.equal(this.save!.levels[1]?.bestTime, time);
});

Given('a mission ending in FAILED', function (this: ScoreWorld) {
  this.savedBefore = {
    ...newSave(),
    levels: { 1: { completions: 1, bestScore: 2000, bestTime: 100, stars: 1 } },
  };
  this.save = commitMission(this.savedBefore, 1, 'FAILED', [], {
    run: { result: { ...baseRun, time: 50 }, stats: EMPTY_RUN_STATS },
    date: DATE,
  });
});

Then('the top runs and best results have not changed', function (this: ScoreWorld) {
  assert.deepEqual(this.save!.topRuns, this.savedBefore!.topRuns);
  assert.deepEqual(this.save!.levels, this.savedBefore!.levels);
});

Given(
  '{int} top runs with a lowest score of {int}',
  function (this: ScoreWorld, count: number, lowest: number) {
    const topRuns: TopRun[] = Array.from({ length: count }, (_, i) => ({
      score: lowest + (count - 1 - i) * 100,
      levelId: 1,
      time: 100,
      date: DATE,
      player: 'Explorer',
    }));
    this.save = { ...newSave(), topRuns };
  },
);

When('a run completes with a score of {int}', function (this: ScoreWorld, score: number) {
  this.save = recordRun(this.save!, 1, { score, time: 100, stars: 1, date: DATE });
});

Then('the list has {int} runs', function (this: ScoreWorld, count: number) {
  assert.equal(this.save!.topRuns.length, count);
});

Then('the {int} run is gone', function (this: ScoreWorld, score: number) {
  assert.equal(
    this.save!.topRuns.some((run) => run.score === score),
    false,
  );
});

Given(
  'best scores of {int} on level {int} and {int} on level {int}',
  function (this: ScoreWorld, first: number, a: number, second: number, b: number) {
    const record = (bestScore: number) => ({ completions: 1, bestScore, bestTime: 1, stars: 1 });
    this.save = { ...newSave(), levels: { [a]: record(first), [b]: record(second) } };
  },
);

Then('the campaign total is {int}', function (this: ScoreWorld, total: number) {
  assert.equal(campaignTotal(this.save!), total);
});

// Achievements

Given('the achievement {word} is locked', function (this: ScoreWorld, id: string) {
  this.save = newSave();
  assert.equal(this.save.achievements[id], undefined);
});

Then('{word} is unlocked', function (this: ScoreWorld, id: string) {
  assert.ok(this.save!.achievements[id] !== undefined, id);
});

Given(
  'a mission that lands with impact under {int} m\\/s and later ends in FAILED',
  function (this: ScoreWorld, impact: number) {
    const stats: RunStats = { ...EMPTY_RUN_STATS, softestLanding: impact - 1 };
    this.save = commitMission(newSave(), 1, 'FAILED', [], {
      run: { result: baseRun, stats },
      date: DATE,
    });
  },
);

Then('{word} is still locked', function (this: ScoreWorld, id: string) {
  assert.equal(this.save!.achievements[id], undefined);
});

Given('a save with {int} explosions', function (this: ScoreWorld, explosions: number) {
  this.save = { ...newSave(), stats: { explosions } };
});

When('the lander explodes', function (this: ScoreWorld) {
  this.save = recordExplosion(this.save!, DATE);
});

Given('level {int} was completed before', function (this: ScoreWorld, id: number) {
  this.save = commitMission(newSave(), id, 'COMPLETE');
});

When('the player replays level {int} and commits an item', function (this: ScoreWorld, id: number) {
  this.save = commitMission(this.save!, id, 'COMPLETE', [TANK], {
    run: { result: baseRun, stats: EMPTY_RUN_STATS },
    date: DATE,
  });
});

// The commit

Given('a mission reaching COMPLETE', function (this: ScoreWorld) {
  this.run = { ...baseRun, hpLost: 0 };
});

When('the commit is written', function (this: ScoreWorld) {
  const writes: string[] = [];
  const storage: SaveStorage = createSaveStorage(
    { getItem: () => null, setItem: (_key, value) => void writes.push(value) },
    newSave(),
  );
  const store = createSaveStore(storage);
  // Level 3 unlocks tools, so that every part of a commit has something to write.
  store.update((save) =>
    commitMission(save, 3, 'COMPLETE', [TANK], {
      run: { result: this.run!, stats: EMPTY_RUN_STATS },
      date: DATE,
    }),
  );
  this.writes = writes;
});

Then(
  'storage, score, stars, unlocks and achievements are all written in a single save',
  function (this: ScoreWorld) {
    assert.equal(this.writes!.length, 1);
    const written = JSON.parse(this.writes![0]!) as Save;
    assert.ok(written.storage.modules.includes('fuel_tank_1'));
    assert.ok((written.levels[3]?.bestScore ?? 0) > 0);
    assert.equal(written.levels[3]?.stars, 3);
    assert.deepEqual([...written.tools].sort(), ['laser', 'turbines']);
    assert.equal(written.topRuns.length, 1);
    assert.equal(written.achievements.three_stars, DATE);
  },
);

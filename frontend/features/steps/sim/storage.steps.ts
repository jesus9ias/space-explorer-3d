import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { parseSave } from '../../../src/app/persistence/save-io';
import { levelById, LEVELS } from '../../../src/content/levels';
import { MINERALS } from '../../../src/content/minerals';
import { MODULES } from '../../../src/content/modules';
import type { LevelConfig, ModuleId } from '../../../src/content/types';
import { frontierCargo, itemsInCargo } from '../../../src/core/mission/escape';
import type { MissionState } from '../../../src/core/mission/types';
import { compass } from '../../../src/core/tools/tools';
import { effectiveRadarRadius } from '../../../src/core/weather/weather';
import { EMPTY_RUN_STATS } from '../../../src/meta/achievements';
import { commitMission } from '../../../src/meta/progress';
import { createNewSave, type Save } from '../../../src/meta/save';
import { runResultOf } from '../../../src/meta/score';
import en from '../../../src/i18n/en.json' with { type: 'json' };
import es from '../../../src/i18n/es.json' with { type: 'json' };
import {
  input,
  inOrbit,
  newMission,
  parkedAt,
  runUntil,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const VERDANIA = levelById(1);
const TANK_ID = 'verdania.fuel_tank_1';
const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

const realMission = (save: Save, level: LevelConfig = VERDANIA) =>
  newMission({
    level,
    unlockedTools: save.tools,
    collectedItems: save.storage.itemsCollected,
  });

const withTankInCargo = (state: MissionState) =>
  withState(state, {
    items: state.items.map((item) => ({ ...item, collected: item.id === TANK_ID })),
  });

// Cargo and the commit rule

Given('a mission with a mineral and an optional item in cargo', function (this: SimWorld) {
  this.save = newSave();
  const state = withTankInCargo(realMission(this.save));
  this.begin(
    withState(state, {
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    }),
  );
});

When('the mission reaches COMPLETE', function (this: SimWorld) {
  // A mission climbing out plays to its end. One still at its launch had its cargo set by hand.
  if (this.state.phase === 'ESCAPE') {
    const climb = runUntil(
      this.state,
      input({ thrust: true }),
      (state) => state.phase !== 'ESCAPE',
    );
    this.state = climb.state;
    this.events.push(...climb.events);
  }
  if (this.state.phase !== 'DEPARTURE') assert.equal(this.state.phase, 'COMPLETE');
  const { level } = this.state.params;
  // Region II commits what its result screen would: the run and the frontier's cargo.
  const regionTwo =
    level.region === 2
      ? {
          run: { result: runResultOf(this.state), stats: EMPTY_RUN_STATS },
          frontier: frontierCargo(this.state),
        }
      : undefined;
  this.save = commitMission(this.save!, level.id, 'COMPLETE', itemsInCargo(this.state), regionTwo);
});

Then('storage contains the mineral and the module', function (this: SimWorld) {
  assert.ok((this.save!.storage.minerals.verdanite ?? 0) > 0);
  assert.ok(this.save!.storage.modules.includes('fuel_tank_1'));
});

Given('a mission with an optional item in cargo', function (this: SimWorld) {
  this.save = newSave();
  this.begin(withTankInCargo(realMission(this.save)));
});

When(/^the mission ends by (.+?)\s*$/, function (this: SimWorld, ending: string) {
  // Restart and exit never reach the commit. The other endings commit as what they are.
  const result: Record<string, 'FAILED' | 'ABORTED' | null> = {
    'an explosion': 'FAILED',
    'being stranded': 'FAILED',
    'early escape': 'ABORTED',
    restart: null,
    'exit to menu': null,
  };
  const committed = result[ending];
  assert.notEqual(committed, undefined, ending);
  if (committed) {
    this.save = commitMission(this.save!, 1, committed, itemsInCargo(this.state));
  }
});

Then('storage does not contain the module', function (this: SimWorld) {
  assert.deepEqual(this.save!.storage.modules, []);
});

Then('the item is available again on the next run', function (this: SimWorld) {
  const next = realMission(this.save!);
  assert.ok(next.items.some((item) => item.id === TANK_ID && !item.collected));
});

Given(
  'level {int} has already been completed and its item was not collected',
  function (this: SimWorld, id: number) {
    this.save = commitMission(newSave(), id, 'COMPLETE');
    assert.deepEqual(this.save.storage.modules, []);
  },
);

When(
  'the player replays level {int}, collects the item and completes the mission',
  function (this: SimWorld, id: number) {
    const state = withTankInCargo(realMission(this.save!));
    this.save = commitMission(this.save!, id, 'COMPLETE', itemsInCargo(state));
  },
);

Then('storage contains the module', function (this: SimWorld) {
  assert.ok(this.save!.storage.modules.includes('fuel_tank_1'));
});

Given('the module of a level is already in storage', function (this: SimWorld) {
  const state = withTankInCargo(realMission(newSave()));
  this.save = commitMission(newSave(), 1, 'COMPLETE', itemsInCargo(state));
});

When('a new mission starts on that level', function (this: SimWorld) {
  this.begin(realMission(this.save!));
});

Then('the item is not in the level', function (this: SimWorld) {
  assert.equal(
    this.state.items.some((item) => item.id === TANK_ID),
    false,
  );
});

// One definition, because Given and Then cannot share a text: it sets up an empty scenario,
// and checks in one that has already begun.
Then('storage holds {int} verdanite', function (this: SimWorld, count: number) {
  if (!this.save) {
    const save = newSave();
    this.save = { ...save, storage: { ...save.storage, minerals: { verdanite: count } } };
    return;
  }
  assert.equal(this.save.storage.minerals.verdanite, count);
});

When(
  'level {int} with {int} verdanite minerals is completed',
  function (this: SimWorld, id: number, minerals: number) {
    assert.equal(levelById(id).minerals.length, minerals);
    this.save = commitMission(this.save!, id, 'COMPLETE');
  },
);

Given(
  'a level with a buried item that requires the laser, and a save without the laser',
  function (this: SimWorld) {
    this.save = newSave();
  },
);

When('a mission starts', function (this: SimWorld) {
  this.begin(realMission(this.save!));
});

Then('the item exists but cannot be exposed', function (this: SimWorld) {
  const cap = this.state.items.find((item) => item.moduleId === 'laser_cap')!;
  assert.equal(cap.exposed, false);
  assert.equal(this.state.laser, 0);
  const parked = parkedAt(this.state, cap.x, cap.z);
  const { state } = runUntil(parked, input({ laser: true }), () => false, 2);
  assert.equal(state.craters.length, 0);
  assert.equal(state.items.find((item) => item.id === cap.id)!.exposed, false);
});

Given('a save with the laser unlocked', function (this: SimWorld) {
  this.save = { ...newSave(), tools: ['laser'] };
});

When(
  "a mission starts on that level and the player digs at the item's site",
  function (this: SimWorld) {
    const state = realMission(this.save!);
    const cap = state.items.find((item) => item.moduleId === 'laser_cap')!;
    const parked = parkedAt(state, cap.x, cap.z);
    this.begin(
      runUntil(
        parked,
        input({ laser: true }),
        (now) => now.items.find((item) => item.id === cap.id)!.exposed,
        6,
      ).state,
    );
  },
);

Then('the item is exposed and can be collected', function (this: SimWorld) {
  const cap = this.state.items.find((item) => item.moduleId === 'laser_cap')!;
  assert.equal(cap.exposed, true);
  assert.equal(cap.collected, true);
});

// Modules

Given('a level with {int} fuel', function (this: SimWorld, fuel: number) {
  assert.equal(VERDANIA.fuel, fuel);
  this.moduleLevel = { ...VERDANIA, wind: 8 };
});

When('a mission starts with the module {word}', function (this: SimWorld, module: ModuleId) {
  this.begin(newMission({ level: this.moduleLevel!, modules: [module] }));
});

When(
  'a mission starts with {word} and {word}',
  function (this: SimWorld, first: ModuleId, second: ModuleId) {
    this.begin(newMission({ level: this.moduleLevel!, modules: [first, second] }));
  },
);

Then('the mission starts with {int} fuel', function (this: SimWorld, fuel: number) {
  assert.equal(this.state.fuel, fuel);
});

Then('the mission starts with {int} HP', function (this: SimWorld, hp: number) {
  assert.equal(this.state.hp, hp);
});

Then("wind force is half of the level's", function (this: SimWorld) {
  assert.equal(this.state.params.windFactor, 0.5);
});

Then('the safe impact is {int} m\\/s', function (this: SimWorld, impact: number) {
  assert.equal(this.state.params.safeImpact, impact);
});

// The radius the player experiences: the module's, shrunk under an ion storm (spec 18.4).
Then('the radar radius is {int} metres', function (this: SimWorld, radius: number) {
  assert.equal(effectiveRadarRadius(this.state), radius);
});

Then('all minerals are detected from the start', function (this: SimWorld) {
  assert.ok(this.state.minerals.every((mineral) => mineral.detected));
});

Given('a mission started with the module fuel_tank_1', function (this: SimWorld) {
  this.begin(newMission({ level: VERDANIA, modules: ['fuel_tank_1'] }));
});

Then('the level config still has {int} fuel', function (this: SimWorld, fuel: number) {
  assert.equal(this.state.params.level.fuel, fuel);
  assert.equal(VERDANIA.fuel, fuel);
});

Given('an uncollected item {int} metres from the lander', function (this: SimWorld, d: number) {
  const parked = parkedAt(newMission({ level: { wind: 0 } }));
  this.begin(
    withState(parked, {
      items: [
        {
          id: 'near',
          moduleId: 'gyro',
          type: 'surface',
          requires: [],
          x: d,
          y: parked.lander.y + C.CRYSTAL_HEIGHT,
          z: 0,
          exposed: true,
          collected: false,
          beaconTime: 0,
        },
      ],
    }),
  );
});

Then('a beacon shows on the item', function (this: SimWorld) {
  assert.equal(this.state.items[0]!.beaconTime, C.BEACON_TIME);
});

Then('the compass does not point at the item', function (this: SimWorld) {
  const reading = compass(this.state);
  assert.notEqual(reading?.kind === 'mineral' ? reading.id : null, 'near');
});

Given('a level without turbines and a save without turbines', function (this: SimWorld) {
  this.save = newSave();
});

When('a mission starts with battery_1 equipped', function (this: SimWorld) {
  this.begin(newMission({ level: VERDANIA, modules: ['battery_1'] }));
});

Then('the mission has no battery', function (this: SimWorld) {
  assert.equal(this.state.battery, 0);
});

// The shield in orbit

Given(
  'a mission in ORBIT with the module shield_1 equipped and {int} HP',
  function (this: SimWorld, hp: number) {
    this.begin(inOrbit(newMission({ modules: ['shield_1'] })));
    assert.equal(this.state.hp, hp);
  },
);

Then('the shield has {int} charges', function (this: SimWorld, charges: number) {
  assert.equal(this.state.shieldCharges, charges);
});

When(
  'another asteroid reaches the lander after the invulnerability ends',
  function (this: SimWorld) {
    const { state } = this;
    const [first, ...rest] = state.orbit.asteroids;
    const onTop = {
      ...first!,
      x: state.lander.x - 0.5,
      y: state.lander.y + C.LANDER_CENTER_HEIGHT,
      z: 0,
    };
    this.state = withState(state, {
      invulnerable: 0,
      orbit: { ...state.orbit, asteroids: [onTop, ...rest] },
    });
    this.stepOnce();
  },
);

// Tools

Given('a save with no tools', function (this: SimWorld) {
  this.save = newSave();
  assert.deepEqual(this.save.tools, []);
});

Then(
  'the tools {string} and {string} are unlocked',
  function (this: SimWorld, first: string, second: string) {
    assert.deepEqual([...this.save!.tools].sort(), [first, second].sort());
  },
);

Then('a mission on level {int} has the laser available', function (this: SimWorld, id: number) {
  const state = realMission(this.save!, levelById(id));
  assert.ok(state.params.tools.includes('laser'));
  assert.ok(state.laser > 0);
});

// Tampering

Given(
  'a save listing a module that does not exist and a negative best score',
  function (this: SimWorld) {
    const save = newSave();
    this.saveText = JSON.stringify({
      ...save,
      storage: { ...save.storage, modules: ['warp_drive'] },
      levels: { 1: { completions: 1, bestScore: -100, bestTime: 90, stars: 1 } },
    });
  },
);

Then('those values are discarded', function (this: SimWorld) {
  assert.deepEqual(this.save!.storage.modules, []);
  assert.deepEqual(this.save!.levels, {});
  assert.deepEqual(parseSave(this.saveText!, newSave()).warnings.sort(), ['levels', 'storage']);
});

// Content

Then('every item references an existing module', function () {
  const ids = new Set(MODULES.map((module) => module.id));
  for (const level of LEVELS) {
    for (const item of level.items) assert.ok(ids.has(item.moduleId), item.id);
  }
});

Then('every module appears in exactly one level', function () {
  for (const { id } of MODULES) {
    const places = LEVELS.flatMap((level) => level.items).filter((item) => item.moduleId === id);
    assert.equal(places.length, 1, id);
  }
});

Then('no item in the campaign is unreachable once every level is complete', function () {
  const allTools = new Set(LEVELS.flatMap((level) => level.tools));
  for (const level of LEVELS) {
    for (const item of level.items) {
      for (const tool of item.requires) assert.ok(allTools.has(tool), item.id);
      if (item.type === 'buried')
        assert.ok(item.requires.includes('laser') || level.tools.includes('laser'), item.id);
      if (item.type === 'underwater')
        assert.ok(item.requires.includes('turbines') || level.tools.includes('turbines'), item.id);
    }
  }
});

Then('there is one mineral kind for each planet', function () {
  assert.equal(MINERALS.length, LEVELS.length);
  const kinds = LEVELS.map((level) => level.minerals[0]!.mineralKind);
  assert.deepEqual(
    MINERALS.map((mineral) => mineral.kind),
    kinds,
  );
});

Then('no two kinds share a shape or a color', function () {
  assert.equal(new Set(MINERALS.map((mineral) => mineral.shape)).size, MINERALS.length);
  assert.equal(new Set(MINERALS.map((mineral) => mineral.color)).size, MINERALS.length);
});

Then('every kind has a name and lore in both languages', function () {
  for (const catalog of [en, es]) {
    const text = (catalog as unknown as { mineral: Record<string, { name: string; lore: string }> })
      .mineral;
    for (const { kind } of MINERALS) {
      assert.ok(text[kind]?.name && text[kind]?.lore, kind);
    }
  }
});

import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { hudView, messageForEvent } from '../../../src/app/viewmodels/hud';
import { levelById, LEVELS, levelsOfRegion } from '../../../src/content/levels';
import { COMBAT, CONSTANTS } from '../../../src/core/constants';
import { keyInCargo } from '../../../src/core/mission/escape';
import type { MissionState } from '../../../src/core/mission/types';
import { applyLoadout } from '../../../src/meta/loadout';
import { isGameComplete } from '../../../src/meta/progress';
import { createNewSave } from '../../../src/meta/save';
import en from '../../../src/i18n/en.json' with { type: 'json' };
import { measureRegionLevel, regionBalanceIssues } from '../../../tools/balance';
import {
  aloneWithWarlord,
  hoveringBesideWarlord,
  ownedRelics,
  relicMission,
  TEST_BOSS,
  WARLORD_LEVEL_ID,
  type RelicsOwned,
} from '../../support/boss-builder';
import { TEST_COMBAT } from '../../support/combat-builder';
import { eventsOfType, ground, input, runUntil, withState } from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const EXTRAS = { message: null, damageCount: 0, laserHeld: false };
const FIRE = input({ fire: true });
/** Metres between the lander and the Warlord in the fight scenarios: inside every range. */
const FIGHT_DISTANCE = 30;
/** Uses the real constants, on purpose, as CON-07 does (spec 3.6). */
const BALANCE_SEEDS = 20;
const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

const warlord = (world: SimWorld) => {
  assert.ok(world.state.warlord, 'the Warlord is there');
  return world.state.warlord;
};

/** Level 24 in ESCAPE with these relics, the lander hovering in reach of the Warlord. */
function fight(world: SimWorld, relics: RelicsOwned, shieldDown = false): void {
  world.save = newSave();
  const state = hoveringBesideWarlord(
    aloneWithWarlord(relicMission(WARLORD_LEVEL_ID, ownedRelics(relics))),
    FIGHT_DISTANCE,
  );
  const ready = shieldDown
    ? withState(state, { warlord: { ...state.warlord!, shieldDown: TEST_BOSS.SHIELD_DOWN_TIME } })
    : state;
  world.begin(ready);
}

/** Every required mineral collected but one on the surface, and the lander parked on it. */
function oneMineralLeft(state: MissionState): MissionState {
  const last = state.minerals.find((mineral) => mineral.type === 'surface');
  assert.ok(last, 'the level has a surface mineral');
  return withState(state, {
    phase: 'SURFACE',
    phaseTime: 0,
    aliens: [],
    weather: { ...state.weather, lightning: null, meteors: null, gust: null },
    minerals: state.minerals.map((mineral) => ({
      ...mineral,
      collected: mineral.id !== last.id,
      exposed: true,
    })),
    lander: {
      x: last.x,
      y: ground(state, last.x, last.z),
      z: last.z,
      vx: 0,
      vy: 0,
      vz: 0,
      parked: true,
    },
  });
}

// BOS-01 and BOS-11

Given(
  'a mission on level {int} with one required mineral left',
  function (this: SimWorld, id: number) {
    this.save = newSave();
    this.begin(oneMineralLeft(relicMission(id)));
  },
);

When('it is collected', function (this: SimWorld) {
  this.stepOnce();
  assert.ok(this.state.minerals.every((mineral) => mineral.collected));
});

When('the last required mineral is collected', function (this: SimWorld) {
  this.begin(oneMineralLeft(this.state));
  this.stepOnce();
  assert.ok(this.state.minerals.every((mineral) => mineral.collected));
});

Then('the Warlord arrives', function (this: SimWorld) {
  assert.equal(eventsOfType(this.events, 'BossArrived').length, 1);
  assert.ok(warlord(this).arriving > 0, 'it is descending');
  assert.equal(warlord(this).hp, TEST_BOSS.BOSS_HP);
});

Then('no Warlord arrives', function (this: SimWorld) {
  assert.equal(this.state.phase, 'ESCAPE');
  assert.equal(eventsOfType(this.events, 'BossArrived').length, 0);
  assert.equal(this.state.warlord, null);
});

Then('the mission is in {word}', function (this: SimWorld, phase: string) {
  assert.equal(this.state.phase, phase);
});

// BOS-02 to BOS-05

Given('storage holds {int} shards and the lens', function (this: SimWorld, shards: number) {
  fight(this, { shards, lens: true });
});

Given('storage holds {int} shards', function (this: SimWorld, shards: number) {
  fight(this, { shards });
});

Given(
  'storage holds {int} shards and no lens, and the shield is down',
  function (this: SimWorld, shards: number) {
    fight(this, { shards }, true);
  },
);

Given(
  'storage holds {int} shards and the lens, and the shield is down',
  function (this: SimWorld, shards: number) {
    fight(this, { shards, lens: true }, true);
  },
);

When(
  'the player presses the radar within {int} metres of the Warlord',
  function (this: SimWorld, metres: number) {
    const { lander } = this.state;
    const boss = warlord(this);
    const center = { x: lander.x, y: lander.y + C.LANDER_CENTER_HEIGHT, z: lander.z };
    assert.ok(Math.hypot(boss.x - center.x, boss.y - center.y, boss.z - center.z) <= metres);
    this.stepOnce(input({ radarPressed: true }));
  },
);

Then('the shield stays up', function (this: SimWorld) {
  assert.equal(warlord(this).shieldDown, 0);
  assert.equal(eventsOfType(this.events, 'ShieldDown').length, 0);
});

Then('the HUD says {int} of {int} shards', function (this: SimWorld, owned: number, all: number) {
  const messages = this.events.map((event) => messageForEvent(event)).filter(Boolean);
  const incomplete = messages.find((message) => message!.key === 'disruptorIncomplete');
  assert.ok(incomplete, 'the HUD says the disruptor is incomplete');
  assert.equal(incomplete.params.shards, owned);
  assert.match(en.prompt.disruptorIncomplete, new RegExp(`\\{\\{shards\\}\\} of ${all}`));
});

Then('the shield is down for {int} seconds', function (this: SimWorld, seconds: number) {
  assert.equal(eventsOfType(this.events, 'ShieldDown').length, 1);
  assert.ok(Math.abs(warlord(this).shieldDown - seconds) < 1e-6);
  this.advance(seconds - 1 / 60);
  assert.ok(warlord(this).shieldDown > 0, 'still down just before the end');
  this.advance(1 / 60);
  assert.equal(warlord(this).shieldDown, 0);
  assert.equal(eventsOfType(this.events, 'ShieldUp').length, 1);
});

When('the player fires at the Warlord', function (this: SimWorld) {
  this.advance(1, FIRE);
  assert.equal(this.state.target, 'warlord');
});

When('the player fires at the Warlord for {int} second(s)', function (this: SimWorld, s: number) {
  this.advance(s, FIRE);
});

Then('it loses no HP', function (this: SimWorld) {
  assert.equal(warlord(this).hp, TEST_BOSS.BOSS_HP);
  assert.ok(this.state.laser < this.initial.laser, 'the beam still spends charge');
});

Then('the HUD says the beam scatters', function (this: SimWorld) {
  assert.equal(hudView(this.state, EXTRAS).prompt?.key, 'beamScatters');
});

Then('it loses {int} HP', function (this: SimWorld, hp: number) {
  assert.ok(Math.abs(TEST_BOSS.BOSS_HP - warlord(this).hp - hp) < 1e-6, `${warlord(this).hp}`);
});

// BOS-06

Given('the Warlord with {int} HP left and its shield down', function (this: SimWorld, hp: number) {
  fight(this, { shards: 3, lens: true }, true);
  this.begin(withState(this.state, { warlord: { ...this.state.warlord!, hp } }));
});

When('it is destroyed', function (this: SimWorld) {
  const result = runUntil(this.state, FIRE, (state) => state.warlord?.alive === false, 2);
  this.baseline = this.state;
  this.state = result.state;
  this.events.push(...result.events);
  assert.equal(eventsOfType(this.events, 'BossDefeated').length, 1);
});

Then('the wormhole key lies on the ground below it', function (this: SimWorld) {
  const boss = warlord(this);
  const key = this.state.wormholeKey;
  assert.ok(key, 'the key dropped');
  assert.equal(key.collected, false);
  assert.deepEqual([key.x, key.z], [boss.x, boss.z]);
  assert.ok(Math.abs(key.y - (ground(this.state, key.x, key.z) + C.CRYSTAL_HEIGHT)) < 1e-9);
});

// BOS-07, BOS-09 and REG-07

/** Metres under the escape altitude where the lander is still climbing out. */
const NEAR_ESCAPE = 5;

/** Level 24 with every mineral collected, the lander climbing the last metres to escape. */
function escaping(withKey: boolean): MissionState {
  const state = aloneWithWarlord(relicMission(WARLORD_LEVEL_ID, ownedRelics({ shards: 3 })));
  return withState(state, {
    time: 100,
    escapeArmed: true,
    lander: { x: 0, y: C.START_ALTITUDE - NEAR_ESCAPE, z: 0, vx: 0, vy: 20, vz: 0, parked: false },
    wormholeKey: withKey ? { x: 0, y: 0, z: 0, collected: true } : null,
  });
}

Given('a mission on level 24 with the key in cargo', function (this: SimWorld) {
  this.save = newSave();
  this.begin(escaping(true));
  assert.equal(keyInCargo(this.state), true);
});

Given('a mission on level 24 that escapes without the wormhole key', function (this: SimWorld) {
  this.save = newSave();
  this.begin(escaping(false));
  assert.equal(keyInCargo(this.state), false);
});

Then('storage holds the wormhole key', function (this: SimWorld) {
  assert.equal(this.save!.frontier.wormholeKey, true);
});

Then('storage does not hold the wormhole key', function (this: SimWorld) {
  assert.equal(this.save!.frontier.wormholeKey, false);
});

Then('the game is complete', function (this: SimWorld) {
  assert.equal(isGameComplete(this.save!), true);
});

Then('the game is not complete', function (this: SimWorld) {
  assert.equal(isGameComplete(this.save!), false);
});

Then('level {int} is completed with its stars', function (this: SimWorld, id: number) {
  const record = this.save!.levels[id];
  assert.equal(record?.completions, 1);
  assert.ok((record?.stars ?? 0) > 0);
});

// BOS-08

Given('the Warlord has arrived', function (this: SimWorld) {
  this.save = newSave();
  const state = hoveringBesideWarlord(
    aloneWithWarlord(relicMission(WARLORD_LEVEL_ID)),
    FIGHT_DISTANCE,
  );
  // It fires as it likes from now on.
  this.begin(withState(state, { warlord: { ...state.warlord!, cooldown: 0 }, escapeArmed: true }));
});

When('the lander climbs to the escape altitude', function (this: SimWorld) {
  const climb = input({ thrust: true });
  const result = runUntil(this.state, climb, (state) => state.phase !== 'ESCAPE', 120);
  this.state = result.state;
  this.events.push(...result.events);
  assert.ok(eventsOfType(this.events, 'BossCharging').length > 0, 'the Warlord fought');
});

// BOS-10

Given(
  'the Warlord with its cooldown over and the lander moving sideways',
  function (this: SimWorld) {
    fight(this, {});
    const boss = this.state.warlord!;
    this.begin(
      withState(this.state, {
        warlord: { ...boss, cooldown: 0 },
        lander: { vx: 3, vz: 4 },
      }),
    );
  },
);

When('it fires', function (this: SimWorld) {
  this.stepOnce();
  assert.equal(eventsOfType(this.events, 'BossCharging').length, 1);
});

Then(
  'it locks {int} points: the lander, and {int} metres ahead of and behind it',
  function (this: SimWorld, count: number, metres: number) {
    const { lander } = this.state;
    const locks = warlord(this).locks;
    assert.ok(locks);
    assert.equal(locks.length, count);
    assert.equal(count, TEST_BOSS.BOSS_VOLLEY);
    const speed = Math.hypot(lander.vx, lander.vz);
    const center = { x: lander.x, y: lander.y + C.LANDER_CENTER_HEIGHT, z: lander.z };
    const along = (k: number) => ({
      x: center.x + (lander.vx / speed) * metres * k,
      y: center.y,
      z: center.z + (lander.vz / speed) * metres * k,
    });
    const expected = [center, along(1), along(-1)];
    for (const point of expected) {
      assert.ok(
        locks.some(
          (lock) => Math.hypot(lock.x - point.x, lock.y - point.y, lock.z - point.z) < 1e-6,
        ),
        JSON.stringify(point),
      );
    }
  },
);

// REL-06

Given('storage holds {int} power cells', function (this: SimWorld, cells: number) {
  this.save = { ...newSave(), frontier: { ...newSave().frontier, relics: ownedRelics({ cells }) } };
});

Then(
  "a mission on level {int} has {int} more seconds of laser than the level's own",
  function (this: SimWorld, id: number, seconds: number) {
    const state = relicMission(id, this.save!.frontier.relics);
    assert.equal(state.laser - levelById(id).laser, seconds);
    assert.equal(seconds, 3 * TEST_COMBAT.POWER_CELL_LASER);
  },
);

Then("a mission on level {int} has the level's own laser", function (this: SimWorld, id: number) {
  const state = relicMission(id, this.save!.frontier.relics);
  assert.equal(state.laser, levelById(id).laser);
  assert.equal(
    applyLoadout(levelById(id), [], [], C, this.save!.frontier.relics).powerCells,
    undefined,
  );
});

// CON-11

Then('level {int} has the Warlord and no other level has a boss', function (id: number) {
  for (const level of LEVELS) {
    assert.equal(level.boss, level.id === id ? 'warlord' : undefined, level.name);
  }
});

// CON-12

Then('it meets every rule in section 18.10', { timeout: 600000 }, function () {
  const issues = levelsOfRegion(2).flatMap((level) =>
    regionBalanceIssues(measureRegionLevel(level, BALANCE_SEEDS), level, CONSTANTS, COMBAT),
  );
  assert.deepEqual(issues, []);
});

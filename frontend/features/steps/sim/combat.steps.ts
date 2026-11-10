import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { levelById, LEVELS } from '../../../src/content/levels';
import type { LevelConfig } from '../../../src/content/types';
import { aliensDestroyed, itemsInCargo, relicsInCargo } from '../../../src/core/mission/escape';
import { createMission } from '../../../src/core/mission/mission';
import type { AlienState, MissionState } from '../../../src/core/mission/types';
import { compass } from '../../../src/core/tools/tools';
import { applyLoadout } from '../../../src/meta/loadout';
import { commitMission } from '../../../src/meta/progress';
import { createNewSave, type Save } from '../../../src/meta/save';
import {
  alienAt,
  landerCenter,
  newCombatMission,
  pointInSight,
  TEST_COMBAT,
  withAliens,
} from '../../support/combat-builder';
import {
  eventsOfType,
  ground,
  highGround,
  inLake,
  input,
  mineralAt,
  parkedAt,
  runUntil,
  withMinerals,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const K = TEST_COMBAT.ALIEN_KINDS;
const FIRE = input({ fire: true });
const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

/** A mission on a real level, with the frozen values (spec 3.6, D-56). */
function realMission(level: LevelConfig, save: Save = newSave()): MissionState {
  return createMission(applyLoadout(level, [], save.tools, C), {
    orbitSeed: 1,
    collectedItems: save.storage.itemsCollected,
    constants: C,
    combat: TEST_COMBAT,
    ownedRelics: save.frontier.relics,
  });
}

let levelId = 0;
const alien = (world: SimWorld, index = 0): AlienState => world.state.aliens[index]!;

function sentinelInSight(world: SimWorld, distance: number): void {
  const base = parkedAt(newCombatMission());
  const spot = pointInSight(base, distance, true);
  world.begin(withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z)]));
}

// CMB-01 to CMB-03

Given(
  'a sentinel with line of sight to a parked lander {int} metres away',
  function (this: SimWorld, distance: number) {
    sentinelInSight(this, distance);
  },
);

When('its cooldown ends', function (this: SimWorld) {
  assert.equal(alien(this).cooldown, 0);
  this.stepOnce();
});

Then(
  "it locks the lander's position and charges for {float} seconds",
  function (this: SimWorld, seconds: number) {
    assert.deepEqual(alien(this).lock, landerCenter(this.state));
    assert.ok(Math.abs(alien(this).charge - seconds) < 1e-6);
  },
);

Then('only then fires', function (this: SimWorld) {
  this.advance(K.sentinel.charge - 2 / 60);
  assert.equal(eventsOfType(this.events, 'AlienFired').length, 0);
  this.advance(2 / 60);
  assert.equal(eventsOfType(this.events, 'AlienFired').length, 1);
});

Given('a sentinel charging at a parked lander', function (this: SimWorld) {
  sentinelInSight(this, 40);
  this.stepOnce();
  assert.ok(alien(this).charge > 0);
});

When('the charge ends with the lander still there', function (this: SimWorld) {
  this.advance(K.sentinel.charge);
});

Then('the lander loses 1 HP and becomes invulnerable', function (this: SimWorld) {
  assert.equal(this.state.hp, C.START_HP - 1);
  assert.ok(this.state.invulnerable > 0);
});

When('the lander hops at once', function (this: SimWorld) {
  this.stepOnce(input({ thrust: true, thrustPressed: true }));
  this.advance(K.sentinel.charge, input({ thrust: true }));
});

Then('the shot misses', function (this: SimWorld) {
  assert.equal(eventsOfType(this.events, 'AlienFired')[0]?.hit, false);
  assert.equal(this.state.hp, C.START_HP);
});

// CMB-04 and CMB-05

Given('a sentinel behind a ridge from the lander', function (this: SimWorld) {
  const base = parkedAt(newCombatMission());
  const spot = pointInSight(base, 40, false);
  this.begin(withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z)]));
});

Given('a sentinel within sight of a lander under water', function (this: SimWorld) {
  const lake = inLake(newCombatMission(), 1);
  this.begin(withAliens(lake, [alienAt(lake, 'sentinel', lake.lander.x + 20, lake.lander.z)]));
});

Then('it does not charge', function (this: SimWorld) {
  this.advance(2);
  assert.equal(eventsOfType(this.events, 'AlienCharging').length, 0);
});

// CMB-06 to CMB-08

Given(
  'two sentinels at {int} and {int} metres with line of sight',
  function (this: SimWorld, near: number, far: number) {
    const base = parkedAt(newCombatMission());
    const a = pointInSight(base, near, true);
    const b = pointInSight(base, far, true);
    this.begin(
      withAliens(base, [
        alienAt(base, 'sentinel', b.x, b.z, { id: 'far', cooldown: 99 }),
        alienAt(base, 'sentinel', a.x, a.z, { id: 'near', cooldown: 99 }),
      ]),
    );
  },
);

When('the player holds fire', function (this: SimWorld) {
  this.advance(0.5, FIRE);
});

Then('the sentinel at {int} metres is the target', function (this: SimWorld, distance: number) {
  const near = this.state.aliens.find((each) => each.id === 'near')!;
  const metres = Math.hypot(near.x - this.state.lander.x, near.z - this.state.lander.z);
  assert.ok(Math.abs(metres - distance) < 1);
  assert.equal(this.state.target, 'near');
});

Then(
  'it loses {int} HP per second while laser charge drains {int} second per second',
  function (this: SimWorld, dps: number, drain: number) {
    const near = this.state.aliens.find((candidate) => candidate.id === 'near')!;
    assert.ok(Math.abs(near.hp - (K.sentinel.hp - dps * 0.5)) < 0.05);
    assert.ok(Math.abs(this.state.laser - (this.initial.laser - drain * 0.5)) < 0.05);
  },
);

Given('no alien within {int} metres', function (this: SimWorld, range: number) {
  const base = parkedAt(newCombatMission());
  const spot = pointInSight(base, range + 10, true);
  this.begin(withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z, { cooldown: 99 })]));
});

When('the player holds fire for {int} seconds', function (this: SimWorld, seconds: number) {
  this.advance(seconds, FIRE);
});

Then('laser charge is unchanged', function (this: SimWorld) {
  assert.equal(this.state.laser, this.initial.laser);
});

Given(
  'a lander under water with a sentinel {int} metres away',
  function (this: SimWorld, distance: number) {
    const lake = inLake(newCombatMission(), 1);
    const sentinel = alienAt(lake, 'sentinel', lake.lander.x + distance, lake.lander.z);
    this.begin(withAliens(lake, [sentinel]));
  },
);

Then('the sentinel loses no HP', function (this: SimWorld) {
  assert.equal(alien(this).hp, K.sentinel.hp);
});

// CMB-09 and CMB-10

Given('a carrier holding a required mineral', function (this: SimWorld) {
  const base = parkedAt(newCombatMission());
  const spot = pointInSight(base, 30, true);
  const held = { ...mineralAt(base, 'carried', spot.x, spot.z, 'held'), exposed: false };
  const carrier = alienAt(base, 'carrier', spot.x, spot.z, {
    drop: { kind: 'mineral', id: 'held' },
    cooldown: 99,
  });
  this.begin(withAliens(withMinerals(base, [held]), [carrier]));
});

When('it is destroyed', function (this: SimWorld) {
  // The Warlord of BOS-06 (spec 18.8): fire until it falls.
  if (this.state.warlord) {
    const fallen = runUntil(this.state, FIRE, (state) => state.warlord?.alive === false, 2);
    this.baseline = this.state;
    this.state = fallen.state;
    this.events.push(...fallen.events);
    assert.equal(this.state.warlord?.alive, false);
    return;
  }
  this.advance(K.carrier.hp / TEST_COMBAT.LASER_DPS + 0.1, FIRE);
  assert.equal(alien(this).alive, false);
});

Then('the mineral lies on the ground below it', function (this: SimWorld) {
  const mineral = this.state.minerals[0]!;
  const below = ground(this.state, mineral.x, mineral.z) + C.CRYSTAL_HEIGHT;
  assert.ok(mineral.exposed);
  assert.ok(Math.abs(mineral.y - below) < 1e-6);
  assert.ok(Math.hypot(mineral.x - alien(this).x, mineral.z - alien(this).z) < 1e-6);
});

Then('it can be collected by contact', function (this: SimWorld) {
  const mineral = this.state.minerals[0]!;
  const beside = withState(this.state, {
    lander: { x: mineral.x, z: mineral.z, y: ground(this.state, mineral.x, mineral.z) },
  });
  this.begin(beside);
  this.stepOnce();
  assert.ok(this.state.minerals[0]!.collected);
});

Given('a carrier holding the only required mineral left', function (this: SimWorld) {
  const base = parkedAt(newCombatMission());
  const held = { ...mineralAt(base, 'carried', 70, 0, 'held'), exposed: false };
  const carrier = alienAt(base, 'carrier', 70, 0, { drop: { kind: 'mineral', id: 'held' } });
  this.begin(withAliens(withMinerals(base, [held]), [carrier]));
});

Then('the compass points at the carrier', function (this: SimWorld) {
  const reading = compass(this.state);
  assert.equal(reading?.kind, 'mineral');
  if (reading?.kind !== 'mineral') return;
  assert.ok(Math.abs(reading.dx - (alien(this).x - this.state.lander.x)) < 1e-6);
  assert.ok(Math.abs(reading.dz - (alien(this).z - this.state.lander.z)) < 1e-6);
});

Then('says it is held by a carrier', function (this: SimWorld) {
  const reading = compass(this.state);
  assert.ok(reading?.kind === 'mineral' && reading.held === true);
});

// CMB-11

Given('a drone guarding a site', function (this: SimWorld) {
  const base = parkedAt(newCombatMission());
  this.begin(withAliens(base, [alienAt(base, 'drone', 120, 0, { cooldown: 99 })]));
});

Then(
  'it has moved along a circle of {int} metres around the site, {int} metres above the ground',
  function (this: SimWorld, radius: number, height: number) {
    const drone = alien(this);
    const start = this.initial.aliens[0]!;
    assert.ok(Math.hypot(drone.x - start.x, drone.z - start.z) > 1);
    assert.ok(Math.abs(Math.hypot(drone.x - drone.homeX, drone.z - drone.homeZ) - radius) < 1e-3);
    assert.ok(Math.abs(drone.y - (ground(this.state, drone.x, drone.z) + height)) < 1e-3);
  },
);

// CMB-12

Given(
  'a mission where every alien was destroyed and the mission was completed',
  function (this: SimWorld) {
    levelId = 13;
    const state = realMission(levelById(levelId));
    assert.ok(state.aliens.length > 0);
    const done = withState(state, {
      aliens: state.aliens.map((each) => ({ ...each, alive: false, hp: 0 })),
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    });
    this.save = commitMission(newSave(), levelId, 'COMPLETE', itemsInCargo(done), {
      frontier: { relics: relicsInCargo(done), aliensDestroyed: aliensDestroyed(done) },
    });
  },
);

When('a new mission starts on level {int}', function (this: SimWorld, id: number) {
  this.begin(realMission(levelById(id), this.save));
});

Then('every alien is alive', function (this: SimWorld) {
  assert.ok(this.state.aliens.length > 0);
  assert.ok(this.state.aliens.every((each) => each.alive && each.hp > 0));
});

// CMB-13 and CMB-14

Given('a parked lander over a buried mineral with a sentinel in range', function (this: SimWorld) {
  const base = newCombatMission();
  const spot = highGround(base, 12);
  const parked = parkedAt(base, spot.x, spot.z);
  const buried = mineralAt(parked, 'buried', spot.x, spot.z);
  const sentinel = alienAt(parked, 'sentinel', spot.x + 20, spot.z, { cooldown: 99 });
  this.begin(withAliens(withMinerals(parked, [buried]), [sentinel]));
});

When('the player holds dig and fire', function (this: SimWorld) {
  this.advance(1, input({ laser: true, fire: true }));
});

Then('it digs', function (this: SimWorld) {
  assert.ok(this.state.lasing);
  assert.ok(this.state.craters.length > 0);
});

Given('a mission on level {int}', function (this: SimWorld, id: number) {
  levelId = id;
  this.save = newSave();
  const state = realMission(levelById(id), { ...newSave(), tools: ['turbines', 'laser'] });
  this.begin(parkedAt(state));
});

// Relics

const SHARD = 'nimbara.disruptor_shard';

const relicAlien = (state: MissionState) =>
  state.aliens.find((each) => each.drop?.kind === 'relic');

Given(
  'a mission on level {int} that destroys no optional alien',
  function (this: SimWorld, id: number) {
    levelId = id;
    this.save = newSave();
    this.begin(realMission(levelById(id)));
  },
);

When('the player collects every required mineral and escapes', function (this: SimWorld) {
  // The carriers fall, their minerals are collected, and the lander reaches the escape altitude.
  const state = withState(this.state, {
    phase: 'ESCAPE',
    escapeArmed: true,
    aliens: this.state.aliens.map((each) =>
      each.kind === 'carrier' ? { ...each, alive: false, hp: 0 } : each,
    ),
    minerals: this.state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    lander: { y: C.START_ALTITUDE + 1, vy: 10, parked: false },
  });
  this.begin(state);
  this.stepOnce();
  this.save = commitMission(this.save!, levelId, 'COMPLETE', itemsInCargo(this.state), {
    frontier: { relics: relicsInCargo(this.state), aliensDestroyed: aliensDestroyed(this.state) },
  });
});

Then('the mission is complete', function (this: SimWorld) {
  assert.equal(this.state.phase, 'COMPLETE');
});

Then('no relic is committed', function (this: SimWorld) {
  assert.deepEqual(this.save!.frontier.relics, []);
});

/** Destroys the relic's alien where it stands, then lands on the relic. */
function takeRelic(world: SimWorld): void {
  const holder = relicAlien(world.state)!;
  const near = withState(world.state, {
    phase: 'SURFACE',
    aliens: world.state.aliens.map((each) =>
      each.id === holder.id ? { ...each, hp: 0.001, cooldown: 99 } : { ...each, cooldown: 99 },
    ),
    lander: {
      x: holder.x + 10,
      z: holder.z,
      y: ground(world.state, holder.x + 10, holder.z) + 15,
      vx: 0,
      vy: 0,
      vz: 0,
      parked: false,
    },
  });
  world.begin(near);
  world.advance(0.2, FIRE);
  const dropped = world.state.relics.find((relic) => relic.dropped)!;
  assert.ok(dropped, 'the relic dropped');
  world.begin(
    withState(world.state, {
      lander: { x: dropped.x, z: dropped.z, y: dropped.y, vx: 0, vy: 0, vz: 0, parked: true },
    }),
  );
  world.stepOnce();
}

Given('a mission on level {int} with the shard in cargo', function (this: SimWorld, id: number) {
  levelId = id;
  this.save = newSave();
  this.begin(realMission(levelById(id)));
  takeRelic(this);
  assert.deepEqual(relicsInCargo(this.state), [SHARD]);
});

When(
  "the shard's alien is destroyed, the shard is collected and the mission completes",
  function (this: SimWorld) {
    takeRelic(this);
    this.save = commitMission(this.save!, levelId, 'COMPLETE', itemsInCargo(this.state), {
      frontier: { relics: relicsInCargo(this.state), aliensDestroyed: aliensDestroyed(this.state) },
    });
  },
);

When('the mission ends in FAILED', function (this: SimWorld) {
  this.save = commitMission(this.save!, levelId, 'FAILED', itemsInCargo(this.state), {
    frontier: { relics: relicsInCargo(this.state), aliensDestroyed: aliensDestroyed(this.state) },
  });
});

Then('storage holds the shard of level {int}', function (this: SimWorld, id: number) {
  assert.equal(id, 15);
  assert.deepEqual(this.save!.frontier.relics, [SHARD]);
});

Then('storage does not hold the shard of level {int}', function (this: SimWorld, id: number) {
  assert.equal(id, 15);
  assert.deepEqual(this.save!.frontier.relics, []);
});

Given('the shard of level {int} is already in storage', function (this: SimWorld, id: number) {
  levelId = id;
  this.save = { ...newSave(), frontier: { ...newSave().frontier, relics: [SHARD] } };
});

When('its alien is destroyed on a new run', function (this: SimWorld) {
  const state = realMission(levelById(levelId), this.save);
  // The alien is still there, and still optional.
  const site = levelById(levelId).aliens!.find((each) => each.drop && 'relic' in each.drop)!;
  const holder = state.aliens.find((each) => each.id === site.id);
  assert.ok(holder);
  this.begin(state);
});

Then('it drops nothing', function (this: SimWorld) {
  assert.equal(relicAlien(this.state), undefined);
  assert.deepEqual(this.state.relics, []);
});

// Content of Region II

const regionTwo = () => LEVELS.filter((level) => level.region === 2);

Then(
  'each level from {int} to {int} has exactly one relic, dropped by a sentinel or a drone',
  function (first: number, last: number) {
    for (const level of regionTwo()) {
      const holders = (level.aliens ?? []).filter((each) => each.drop && 'relic' in each.drop);
      const expected = level.id >= first && level.id <= last ? 1 : 0;
      assert.equal(holders.length, expected, level.name);
      for (const holder of holders) assert.ok(['sentinel', 'drone'].includes(holder.kind));
    }
  },
);

Then(
  'there are {int} shards, {int} lens and {int} power cells',
  function (shards: number, lenses: number, cells: number) {
    const relics = regionTwo().flatMap((level) =>
      (level.aliens ?? []).flatMap((each) =>
        each.drop && 'relic' in each.drop ? [each.drop.relic] : [],
      ),
    );
    const count = (id: string) => relics.filter((relic) => relic === id).length;
    assert.deepEqual(
      [count('disruptor_shard'), count('prism_lens'), count('power_cell')],
      [shards, lenses, cells],
    );
  },
);

Then('every carried mineral is held by exactly one carrier of its level', function () {
  for (const level of LEVELS) {
    for (const mineral of level.minerals.filter((site) => site.type === 'carried')) {
      const holders = (level.aliens ?? []).filter(
        (each) =>
          each.kind === 'carrier' &&
          each.drop &&
          'mineral' in each.drop &&
          each.drop.mineral === mineral.id,
      );
      assert.equal(holders.length, 1, mineral.id);
    }
    for (const carrier of (level.aliens ?? []).filter((each) => each.kind === 'carrier')) {
      assert.ok(carrier.drop && 'mineral' in carrier.drop, carrier.id);
    }
  }
});

Then(
  'every guard is within {int} metres of the site it guards',
  function (this: SimWorld, metres: number) {
    for (const level of LEVELS) {
      for (const guard of (level.aliens ?? []).filter((each) => each.guards)) {
        const site = level.minerals.find((mineral) => mineral.id === guard.guards);
        assert.ok(site, `${guard.id} guards ${guard.guards}`);
        assert.ok(Math.hypot(site.x - guard.x, site.z - guard.z) <= metres, guard.id);
      }
    }
  },
);

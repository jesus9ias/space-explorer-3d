import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { createMission } from '../../../src/core/mission/mission';
import type { BoltState, FighterState, MissionState } from '../../../src/core/mission/types';
import { applyLoadout } from '../../../src/meta/loadout';
import {
  alienAt,
  landerCenter,
  newCombatMission,
  TEST_COMBAT,
  withAliens,
} from '../../support/combat-builder';
import { createFixtureLevel } from '../../support/fixture-level';
import { eventsOfType, ground, inOrbit, input, withState } from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const QUIET_ORBIT = { duration: 45, asteroids: 0, pirates: 0, fighters: 1 };
const EPSILON = 1e-6;

/** An orbit with nothing in it but one fighter, waiting in its pool. */
function quietOrbit(modules: string[] = []): MissionState {
  const level = createFixtureLevel({ region: 2, orbit: QUIET_ORBIT });
  return inOrbit(
    createMission(applyLoadout(level, modules as never[], [], C), {
      orbitSeed: 1,
      collectedItems: [],
      constants: C,
      combat: TEST_COMBAT,
    }),
  );
}

const fighter = (world: SimWorld): FighterState => world.state.orbit.fighters[0]!;

function withFighter(state: MissionState, change: Partial<FighterState>): MissionState {
  const [first, ...rest] = state.orbit.fighters;
  return withState(state, {
    orbit: { ...state.orbit, fighters: [{ ...first!, ...change }, ...rest] },
  });
}

function withBolt(state: MissionState, bolt: BoltState): MissionState {
  return withState(state, { orbit: { ...state.orbit, bolts: [bolt] } });
}

/** A bolt one step away from the lander's center, slightly to its side for the knockback. */
function boltAboutToTouch(state: MissionState): MissionState {
  const center = landerCenter(state);
  const speed = TEST_COMBAT.FIGHTER_BOLT_SPEED;
  return withBolt(state, {
    x: center.x - 0.3,
    y: center.y,
    z: -speed / 60,
    vx: 0,
    vy: 0,
    vz: speed,
  });
}

// XAU-01

Given('an orbit with one fighter holding ahead of the lander', function (this: SimWorld) {
  const base = quietOrbit();
  const center = landerCenter(base);
  this.begin(
    withFighter(base, {
      active: true,
      x: center.x + 4,
      y: center.y + 3,
      z: -TEST_COMBAT.FIGHTER_HOLD_Z,
      life: 1,
      cooldown: 0,
      charge: 0,
      lock: null,
    }),
  );
});

When("the fighter's cooldown ends", function (this: SimWorld) {
  assert.equal(fighter(this).cooldown, 0);
  this.stepOnce();
});

Then('it charges for {int} second', function (this: SimWorld, seconds: number) {
  assert.ok(Math.abs(fighter(this).charge - seconds) < EPSILON);
  assert.equal(eventsOfType(this.events, 'FighterCharging').length, 1);
  assert.deepEqual(fighter(this).lock, landerCenter(this.state));
});

Then("fires a bolt at the lander's position at the start of the charge", function (this: SimWorld) {
  const lock = fighter(this).lock!;
  // The lander moves away during the charge, and the bolt still goes to the locked point.
  this.advance(TEST_COMBAT.FIGHTER_CHARGE - 2 / 60, input({ moveX: 1 }));
  assert.equal(eventsOfType(this.events, 'FighterFired').length, 0);
  assert.equal(this.state.orbit.bolts.length, 0);
  this.advance(2 / 60, input({ moveX: 1 }));
  assert.equal(eventsOfType(this.events, 'FighterFired').length, 1);
  const [bolt] = this.state.orbit.bolts;
  assert.ok(bolt);
  assert.ok(this.state.lander.x - lock.x > 1, 'the lander moved off the locked point');

  const speed = Math.hypot(bolt.vx, bolt.vy, bolt.vz);
  assert.ok(Math.abs(speed - TEST_COMBAT.FIGHTER_BOLT_SPEED) < EPSILON);
  const toLock = { x: lock.x - bolt.x, y: lock.y - bolt.y, z: lock.z - bolt.z };
  const length = Math.hypot(toLock.x, toLock.y, toLock.z);
  assert.ok(Math.abs(toLock.x / length - bolt.vx / speed) < EPSILON);
  assert.ok(Math.abs(toLock.y / length - bolt.vy / speed) < EPSILON);
  assert.ok(Math.abs(toLock.z / length - bolt.vz / speed) < EPSILON);
});

// XAU-02 and XAU-03

Given('a bolt about to touch the lander', function (this: SimWorld) {
  this.begin(boltAboutToTouch(quietOrbit()));
});

Given('a mission with shield_1 and a bolt about to touch the lander', function (this: SimWorld) {
  const base = quietOrbit(['shield_1']);
  assert.equal(base.shieldCharges, 1);
  this.begin(boltAboutToTouch(base));
});

When('it touches', function (this: SimWorld) {
  this.stepOnce();
});

Then('the lander loses 1 HP, is knocked back and becomes invulnerable', function (this: SimWorld) {
  assert.equal(this.state.hp, this.initial.hp - 1);
  const [damage] = eventsOfType(this.events, 'Damaged');
  assert.equal(damage?.source, 'bolt');
  assert.ok(this.state.lander.vx > C.KNOCKBACK / 2, 'pushed away from the bolt');
  assert.ok(this.state.invulnerable > C.INVULNERABLE_TIME - 2 / 60);
  assert.equal(this.state.orbit.bolts.length, 0);
});

Then('a shield charge is spent and the HP are unchanged', function (this: SimWorld) {
  assert.equal(this.state.shieldCharges, this.initial.shieldCharges - 1);
  assert.equal(this.state.hp, this.initial.hp);
  assert.equal(eventsOfType(this.events, 'ShieldAbsorbed')[0]?.source, 'bolt');
});

// XAU-04. "its cooldown ends" is the step of CMB-01, on the first alien.

Given(
  'an interceptor at {int} metres with the descending lander within its sight',
  function (this: SimWorld, altitude: number) {
    const base = newCombatMission();
    const sight = TEST_COMBAT.ALIEN_KINDS.interceptor.sight;
    const below = sight / 2;
    assert.ok(altitude - below - ground(base, 0, 0) > 100, 'the lander is high in its descent');
    const descending = withState(base, {
      phase: 'DESCENT',
      phaseTime: 0,
      lander: { x: 0, y: altitude - below, z: 0, vx: 0, vy: -5, vz: 0, parked: false },
    });
    const interceptor = alienAt(descending, 'interceptor', below / 2, 0, { y: altitude });
    this.begin(withAliens(descending, [interceptor]));
  },
);

Then('it charges and fires at the lander', function (this: SimWorld) {
  const interceptor = this.state.aliens[0]!;
  assert.deepEqual(interceptor.lock, landerCenter(this.state));
  assert.ok(Math.abs(interceptor.charge - TEST_COMBAT.ALIEN_KINDS.interceptor.charge) < EPSILON);
  const lock = interceptor.lock!;
  this.advance(TEST_COMBAT.ALIEN_KINDS.interceptor.charge);
  assert.equal(this.state.phase, 'DESCENT');
  const [shot] = eventsOfType(this.events, 'AlienFired');
  assert.equal(shot?.id, interceptor.id);
  assert.deepEqual(shot?.at, lock);
});

import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import type { MissionState } from '../../../src/core/mission/types';
import { TEST_COMBAT as K } from '../../support/combat-builder';
import { eventsOfType, input, withState } from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import {
  angleBetween,
  fighterHolding,
  pirateAhead,
  TEST_VARIETY as V,
  varietyOrbit,
} from '../../support/variety-builder';
import type { SimWorld } from './world';

const EPSILON = 1e-6;

const pirateVelocity = (state: MissionState) => {
  const p = state.orbit.pirates[0]!;
  return { x: p.vx, y: p.vy, z: p.vz };
};

const centerOf = (state: MissionState) => ({
  x: state.lander.x,
  y: state.lander.y + C.LANDER_CENTER_HEIGHT,
});

// HUN-01, HUN-03

Given('a level whose asteroid mix has only shards', function (this: SimWorld) {
  this.begin(varietyOrbit({ asteroids: 30, asteroidMix: { shard: 1 } }, { god: true }));
});

Given('a level whose asteroid mix has only pebbles', function (this: SimWorld) {
  this.begin(varietyOrbit({ asteroids: 30, asteroidMix: { pebble: 1 } }, { god: true }));
});

When('the orbit starts', function (this: SimWorld) {
  this.advance(1 / 60);
});

Then('every asteroid is a shard, stretched along its own axis', function (this: SimWorld) {
  for (const a of this.state.orbit.asteroids) {
    assert.equal(a.kind, 'shard');
    assert.equal(a.stretch, V.ASTEROID_KINDS.shard.stretch);
    assert.ok(Math.abs(Math.hypot(a.axisX!, a.axisY!, a.axisZ!) - 1) < EPSILON);
  }
});

Then(
  'every asteroid closes on the lander faster than the forward speed',
  function (this: SimWorld) {
    for (const a of this.state.orbit.asteroids) {
      assert.equal(a.kind, 'pebble');
      assert.ok(C.FORWARD_SPEED + a.driftZ > C.FORWARD_SPEED);
    }
  },
);

// HUN-02

Given(
  "a mission in ORBIT with 3 HP and a shard lying across the lander's path",
  function (this: SimWorld) {
    const start = varietyOrbit({ asteroids: 1, asteroidMix: { shard: 1 } });
    assert.equal(start.hp, 3);
    const center = centerOf(start);
    // Its middle is 5 u to the side: a sphere of its radius would miss.
    const shard = {
      ...start.orbit.asteroids[0]!,
      x: center.x - 5,
      y: center.y,
      z: -2,
      scale: 2,
      radius: 2 * C.ASTEROID_RADIUS_FACTOR,
      axisX: 1,
      axisY: 0,
      axisZ: 0,
      driftX: 0,
      driftY: 0,
      driftZ: 0,
    };
    this.begin(withState(start, { orbit: { ...start.orbit, asteroids: [shard] } }));
  },
);

When('the tip of the shard reaches the lander', function (this: SimWorld) {
  this.advance(0.1);
});

// HUN-04 to HUN-06

Given(
  'an orbit with aggression {float} and a pirate {int} units ahead',
  function (this: SimWorld, aggression: number, distance: number) {
    this.begin(pirateAhead(varietyOrbit({ pirates: 1, aggression }, { god: true }), distance));
  },
);

When('the lander moves right for 1 second', function (this: SimWorld) {
  this.advance(1, input({ moveX: 1 }));
});

When('the lander moves right for half a second', function (this: SimWorld) {
  this.advance(0.5, input({ moveX: 1 }));
});

Then("the pirate's heading has not turned", function (this: SimWorld) {
  const turned = angleBetween(pirateVelocity(this.initial), pirateVelocity(this.state));
  assert.ok(turned < EPSILON, `turned ${turned} rad`);
});

Then(
  "the pirate has turned toward the lander's way, by at most its turn rate",
  function (this: SimWorld) {
    const turned = angleBetween(pirateVelocity(this.initial), pirateVelocity(this.state));
    assert.ok(turned > 0.05, `turned only ${turned} rad`);
    assert.ok(turned <= V.PIRATE_TURN_RATE + EPSILON, `turned ${turned} rad`);
    assert.ok(this.state.orbit.pirates[0]!.vx > 0);
  },
);

// HUN-07

Given(
  'an orbit with aggression 1 and a fighter holding ahead of a lander moving right',
  function (this: SimWorld) {
    const start = fighterHolding(varietyOrbit({ fighters: 1, aggression: 1 }, { god: true }), {
      cooldown: 0,
    });
    this.begin(withState(start, { lander: { ...start.lander, vx: 15 } }));
  },
);

// "the fighter's cooldown ends" is the step of XAU-01.

Then('it locks a point to the right of the lander, on its way', function (this: SimWorld) {
  const fighter = this.state.orbit.fighters[0]!;
  assert.ok(fighter.charge > 0, 'it charges');
  assert.ok(fighter.lock!.x > this.state.lander.x + 1, `lock at ${fighter.lock!.x}`);
});

// HUN-08

Given('an orbit with aggression 1 and a fighter about to fire', function (this: SimWorld) {
  const start = varietyOrbit({ fighters: 1, aggression: 1 }, { god: true });
  const center = centerOf(start);
  this.begin(fighterHolding(start, { charge: 0.01, lock: { x: center.x, y: center.y, z: 0 } }));
});

When('its charge ends', function (this: SimWorld) {
  this.advance(1 / 60);
});

Then(
  'it fires {int} bolts, {int} units apart on X',
  function (this: SimWorld, count: number, apart: number) {
    const lock = this.initial.orbit.fighters[0]!.lock!;
    const xs = this.state.orbit.bolts
      .map((b) => b.x + (b.vx * (lock.z - b.z)) / b.vz)
      .sort((a, b) => a - b);
    assert.equal(xs.length, count);
    for (let i = 1; i < xs.length; i++) assert.ok(Math.abs(xs[i]! - xs[i - 1]! - apart) < EPSILON);
  },
);

// HUN-09

Given('an orbit with aggression 1 and a fighter at the end of its life', function (this: SimWorld) {
  const start = varietyOrbit({ fighters: 1, aggression: 1 }, { god: true });
  this.begin(fighterHolding(start, { life: K.FIGHTER_MAX_LIFE - 0.01 }));
});

When('it reaches its maximum life', function (this: SimWorld) {
  this.advance(1 / 30);
});

Then('it dives at the lander instead of leaving', function (this: SimWorld) {
  const fighter = this.state.orbit.fighters[0]!;
  assert.ok(fighter.active);
  assert.ok(fighter.dive, 'it dives');
  assert.ok(fighter.dive.vz > 0);
});

Then('a FighterDiving event is emitted', function (this: SimWorld) {
  assert.equal(eventsOfType(this.events, 'FighterDiving').length, 1);
});

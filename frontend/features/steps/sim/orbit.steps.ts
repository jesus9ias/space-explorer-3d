import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import type { InputFrame } from '../../../src/core/mission/types';
import {
  eventsOfType,
  inOrbit,
  input,
  newMission,
  runUntil,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const INPUTS: Record<string, Partial<InputFrame>> = {
  'moveX +1': { moveX: 1 },
  'moveX -1': { moveX: -1 },
  'moveY +1': { moveY: 1 },
  'moveY -1': { moveY: -1 },
};

// Scenarios about flying use god mode, so that a random collision cannot disturb them.
function flying(world: SimWorld): void {
  world.begin(inOrbit(newMission({ orbitGod: true })));
}

function collisionState(world: SimWorld): void {
  world.begin(inOrbit(newMission()));
}

function placeAsteroid(world: SimWorld): void {
  const { state } = world;
  const [first, ...rest] = state.orbit.asteroids;
  const onTop = {
    ...first!,
    x: state.lander.x - 0.5,
    y: state.lander.y + C.LANDER_CENTER_HEIGHT,
    z: 0,
  };
  world.state = withState(state, { orbit: { ...state.orbit, asteroids: [onTop, ...rest] } });
}

function placePirate(world: SimWorld): void {
  const { state } = world;
  const [first, ...rest] = state.orbit.pirates;
  const onTop = {
    ...first!,
    active: true,
    x: state.lander.x - 0.5,
    y: state.lander.y + C.LANDER_CENTER_HEIGHT,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
  };
  world.state = withState(state, { orbit: { ...state.orbit, pirates: [onTop, ...rest] } });
}

Given('a new mission', function (this: SimWorld) {
  this.begin(newMission());
});

Given('a mission in ORBIT with the lander at the center', function (this: SimWorld) {
  flying(this);
});

Given('a mission in ORBIT', function (this: SimWorld) {
  flying(this);
});

Given('a mission in ORBIT with {int} HP', function (this: SimWorld, hp: number) {
  collisionState(this);
  this.state = withState(this.state, { hp });
  this.baseline = this.state;
});

Given('a mission in ORBIT with the lander invulnerable', function (this: SimWorld) {
  collisionState(this);
  this.state = withState(this.state, { invulnerable: C.INVULNERABLE_TIME });
  this.baseline = this.state;
});

Given('a mission in ORBIT with full fuel', function (this: SimWorld) {
  flying(this);
});

Given(
  'a mission in ORBIT at {int} percent of the distance goal',
  function (this: SimWorld, percent: number) {
    flying(this);
    const { orbit } = this.state;
    this.state = withState(this.state, {
      orbit: { ...orbit, distance: (orbit.goal * percent) / 100 },
    });
  },
);

Given('two missions in ORBIT on the same seed', function (this: SimWorld) {
  flying(this);
});

When(
  'the input is {string} for {int} second(s)',
  function (this: SimWorld, name: string, seconds: number) {
    this.advance(seconds, input(INPUTS[name]!));
  },
);

When('the player flies for {int} seconds', function (this: SimWorld, seconds: number) {
  this.advance(seconds, input({ moveX: 1, moveY: 1 }));
});

When('an asteroid reaches the lander', function (this: SimWorld) {
  placeAsteroid(this);
  this.stepOnce();
});

When('a pirate ship reaches the lander', function (this: SimWorld) {
  placePirate(this);
  this.stepOnce();
});

When('one holds boost and the other does not', function (this: SimWorld) {
  const isPastOrbit = (state: { phase: string }) => state.phase !== 'ORBIT';
  const boosted = runUntil(this.state, input({ boost: true }), isPastOrbit);
  const normal = runUntil(this.state, input({}), isPastOrbit);
  this.boostRatio = boosted.seconds / normal.seconds;
});

When('the goal is reached', function (this: SimWorld) {
  const result = runUntil(this.state, input({}), (state) => state.phase !== 'ORBIT');
  this.state = result.state;
  this.events.push(...result.events);
});

Then('the lander has moved toward {string}', function (this: SimWorld, direction: string) {
  const { x, y } = this.state.lander;
  const moved = { right: x > 1, left: x < -1, up: y > 1, down: y < -1 }[direction];
  assert.equal(moved, true, `x=${x} y=${y}`);
});

Then("the lander's X position keeps increasing during the whole time", function (this: SimWorld) {
  let previous = this.baseline.lander.x;
  for (const state of this.history) {
    assert.ok(state.lander.x > previous, `stopped at x=${state.lander.x}`);
    previous = state.lander.x;
  }
});

Then('all asteroids stay within the field limits around the lander', function (this: SimWorld) {
  for (const state of this.history) {
    for (const asteroid of state.orbit.asteroids) {
      assert.ok(Math.abs(asteroid.x - state.lander.x) <= C.FIELD_HALF_X + 1e-9);
      assert.ok(Math.abs(asteroid.y - state.lander.y) <= C.FIELD_HALF_Y + 1e-9);
    }
  }
});

Then('the lander has {int} HP', function (this: SimWorld, hp: number) {
  assert.equal(this.state.hp, hp);
});

Then('the lander receives knockback away from the asteroid', function (this: SimWorld) {
  // placeAsteroid put the asteroid on the lander's -X side.
  assert.ok(this.state.lander.vx > C.KNOCKBACK / 2, `vx=${this.state.lander.vx}`);
});

Then('the lander is invulnerable for {float} seconds', function (this: SimWorld, seconds: number) {
  assert.ok(Math.abs(this.state.invulnerable - seconds) < 1e-9);
});

Then('a Damaged event is emitted', function (this: SimWorld) {
  assert.equal(eventsOfType(this.events, 'Damaged').length, 1);
});

Then("the lander's HP does not change", function (this: SimWorld) {
  assert.equal(this.state.hp, this.baseline.hp);
});

Then(
  'the boosted mission reaches the distance goal in about half the time',
  function (this: SimWorld) {
    assert.ok(Math.abs(this.boostRatio! - 0.5) < 0.02, `ratio=${this.boostRatio}`);
  },
);

Then('the lander is at the start altitude', function (this: SimWorld) {
  assert.equal(this.state.lander.y, C.START_ALTITUDE);
});

Then('the fuel is still full', function (this: SimWorld) {
  assert.equal(this.state.fuel, this.state.params.fuel);
});

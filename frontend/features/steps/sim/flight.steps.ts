import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import type { InputFrame } from '../../../src/core/mission/types';
import { nextRandom } from '../../../src/core/random';
import {
  eventsOfType,
  inAir,
  input,
  justAboveGround,
  newMission,
  NO_INPUT,
  parkedAt,
  run,
  runUntil,
  stepOnce,
  withState,
} from '../../support/mission-builder';
import type { SimWorld } from './world';

const STRONG_WIND = 14;
const HOLD_SPACE = input({ thrust: true });
const PRESS_SPACE = input({ thrust: true, thrustPressed: true });

Given('a mission in DESCENT on a level with gravity {float}', function (this: SimWorld, g: number) {
  this.begin(inAir(newMission({ level: { gravity: g, wind: 0 } }), 500));
});

Given('a mission in DESCENT falling at {int} m\\/s', function (this: SimWorld, speed: number) {
  this.begin(withState(inAir(newMission({ level: { wind: 0 } })), { lander: { vy: -speed } }));
});

Given('a mission in DESCENT', function (this: SimWorld) {
  this.begin(inAir(newMission({ level: { wind: 0 } })));
});

Given('a mission in DESCENT on a level with wind', function (this: SimWorld) {
  this.begin(inAir(newMission({ level: { wind: 8 } })));
});

Given(
  'a mission falling at {int} m\\/s just above the ground with {int} HP',
  function (this: SimWorld, speed: number, hp: number) {
    const state = justAboveGround(newMission({ level: { wind: 0 } }), -speed);
    this.begin(withState(state, { hp }));
  },
);

Given(
  'a mission falling at {int} m\\/s with {int} m\\/s of sideways speed just above the ground',
  function (this: SimWorld, speed: number, sideways: number) {
    this.begin(justAboveGround(newMission({ level: { wind: 0 } }), -speed, sideways));
  },
);

Given('a parked lander', function (this: SimWorld) {
  this.begin(parkedAt(newMission({ level: { wind: 0 } })));
});

Given('a parked lander on a level with strong wind', function (this: SimWorld) {
  this.begin(parkedAt(newMission({ level: { wind: STRONG_WIND } })));
});

Given('a parked lander with {int} fuel', function (this: SimWorld, fuel: number) {
  this.begin(withState(parkedAt(newMission({ level: { wind: 0 } })), { fuel }));
});

Given('a lander braking with Space held just above the ground', function (this: SimWorld) {
  this.begin(justAboveGround(newMission({ level: { wind: 0 } }), -2));
});

Given('a lander airborne after a hop', function (this: SimWorld) {
  const parked = parkedAt(newMission({ level: { wind: 0 } }));
  this.begin(stepOnce(parked, PRESS_SPACE).state);
});

Given('a lander in the air with {int} fuel', function (this: SimWorld, fuel: number) {
  this.begin(withState(inAir(newMission({ level: { wind: 0 } })), { fuel }));
});

Given('two missions with the same level, seed and input sequence', function (this: SimWorld) {
  // God mode, so that the run reaches the planet instead of ending in orbit.
  this.begin(newMission({ orbitSeed: 1234, orbitGod: true }));
});

When('the player holds Space for {int} second(s)', function (this: SimWorld, seconds: number) {
  this.advance(seconds, HOLD_SPACE);
});

When('the player holds Space', function (this: SimWorld) {
  this.advance(2, HOLD_SPACE);
});

When('the lander touches the ground', function (this: SimWorld) {
  const result = runUntil(
    this.state,
    NO_INPUT,
    (state) => state.lander.parked || state.phase === 'EXPLODING',
    1,
  );
  this.state = result.state;
  this.events.push(...result.events);
});

When('the lander touches the ground with Space still held', function (this: SimWorld) {
  const result = runUntil(this.state, HOLD_SPACE, (state) => state.lander.parked, 5);
  this.state = result.state;
  this.events.push(...result.events);
});

When('the player presses Space', function (this: SimWorld) {
  this.stepOnce(PRESS_SPACE);
});

When('the player holds move forward for {int} seconds', function (this: SimWorld, seconds: number) {
  this.advance(seconds, input({ moveY: 1 }));
});

When('both run for {int} minutes of simulation', function (this: SimWorld, minutes: number) {
  const play = () => {
    const rng = { state: 99 };
    let state = this.state;
    for (let i = 0; i < minutes * 60 * 60; i++) {
      // A new input every half second, the same in both runs.
      if (i % 30 === 0) {
        const pick = (): -1 | 0 | 1 => (Math.floor(nextRandom(rng) * 3) - 1) as -1 | 0 | 1;
        frame = input({
          moveX: pick(),
          moveY: pick(),
          thrust: nextRandom(rng) < 0.7,
          thrustPressed: nextRandom(rng) < 0.5,
          boost: nextRandom(rng) < 0.3,
          laser: nextRandom(rng) < 0.2,
          radarPressed: nextRandom(rng) < 0.2,
        });
      }
      state = stepOnce(state, frame).state;
    }
    return state;
  };
  let frame: InputFrame = NO_INPUT;
  this.finalStates = [play(), play()];
});

Then('the fall distance is greater on higher gravity', function (this: SimWorld) {
  const { level } = this.baseline.params;
  const fallOn = (gravity: number) => {
    const start = inAir(newMission({ level: { gravity, wind: 0 } }), 500);
    return start.lander.y - run(start, NO_INPUT, 5).state.lander.y;
  };
  assert.ok(fallOn(level.gravity) > fallOn(level.gravity / 2));
});

Then('the vertical speed is lower than {int} m\\/s', function (this: SimWorld, speed: number) {
  assert.ok(Math.abs(this.state.lander.vy) < speed);
});

Then('fuel has dropped by {int} unit(s)', function (this: SimWorld, units: number) {
  assert.ok(Math.abs(this.baseline.fuel - this.state.fuel - units) < 1e-6);
});

Then('the lander has moved horizontally', function (this: SimWorld) {
  const { x, z } = this.state.lander;
  assert.ok(Math.hypot(x - this.baseline.lander.x, z - this.baseline.lander.z) > 1);
});

Then('the movement follows the wind direction', function (this: SimWorld) {
  const windSum = this.history.reduce(
    (sum, state) => ({ x: sum.x + state.wind.x, z: sum.z + state.wind.z }),
    { x: 0, z: 0 },
  );
  const moveX = this.state.lander.x - this.baseline.lander.x;
  const moveZ = this.state.lander.z - this.baseline.lander.z;
  const alignment =
    (moveX * windSum.x + moveZ * windSum.z) /
    (Math.hypot(moveX, moveZ) * Math.hypot(windSum.x, windSum.z));
  assert.ok(alignment > 0.9, `alignment=${alignment}`);
});

Then('the lander is parked', function (this: SimWorld) {
  assert.equal(this.state.lander.parked, true);
});

Then('the impact is about {float} m\\/s', function (this: SimWorld, impact: number) {
  const landed = eventsOfType(this.events, 'Landed')[0];
  assert.ok(landed && Math.abs(landed.impact - impact) < 0.3, `impact=${landed?.impact}`);
});

Then('the lander loses {int} HP', function (this: SimWorld, hp: number) {
  assert.equal(this.initial.hp - this.state.hp, hp);
});

Then('the lander has not moved', function (this: SimWorld) {
  const { x, y, z } = this.state.lander;
  assert.deepEqual(
    { x, y, z },
    { x: this.baseline.lander.x, y: this.baseline.lander.y, z: this.baseline.lander.z },
  );
});

Then('no fuel has been used', function (this: SimWorld) {
  assert.equal(this.state.fuel, this.baseline.fuel);
});

Then('a {string} hint event is emitted', function (this: SimWorld, hint: string) {
  assert.equal(hint, 'cannot drive');
  assert.ok(eventsOfType(this.events, 'CannotDrive').length > 0);
});

Then(
  'the lander is airborne with an upward speed of {int} m\\/s',
  function (this: SimWorld, speed: number) {
    assert.equal(this.state.lander.parked, false);
    assert.equal(this.state.lander.vy, speed);
  },
);

Then('the lander stays parked for the next {int} steps', function (this: SimWorld, steps: number) {
  this.baseline = this.state;
  const result = run(this.state, HOLD_SPACE, steps / 60);
  this.state = result.state;
  this.events.push(...result.events);
  for (const state of result.history) assert.equal(state.lander.parked, true);
});

Then('no fuel is used while parked', function (this: SimWorld) {
  assert.equal(this.state.fuel, this.baseline.fuel);
});

Then('the lander has moved forward', function (this: SimWorld) {
  assert.ok(this.state.lander.z < this.baseline.lander.z);
});

Then('the vertical speed keeps growing downward', function (this: SimWorld) {
  let previous = this.baseline.lander.vy;
  for (const state of this.history) {
    assert.ok(state.lander.vy < previous);
    previous = state.lander.vy;
  }
});

Then(
  'the mission state is {word} with the cause {string}',
  function (this: SimWorld, phase: string, cause: string) {
    assert.equal(this.state.phase, phase);
    assert.equal(this.state.failure, cause);
  },
);

Then('their final states are identical', function (this: SimWorld) {
  const [first, second] = this.finalStates!;
  assert.deepEqual(first, second);
  // The run must have left orbit, or it would prove little about the planet.
  assert.ok(first.orbit.asteroids.length === 0, `ended in ${first.phase}`);
});

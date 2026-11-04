import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  inLake,
  input,
  newMission,
  NO_INPUT,
  parkedAt,
  runUntil,
  seaOf,
  stepOnce,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const STRONG_WIND = 14;

Given(
  'a lander underwater with {int} fuel and {int} battery',
  function (this: SimWorld, fuel: number, battery: number) {
    this.begin(withState(inLake(newMission({ level: { wind: 0 } })), { fuel, battery }));
  },
);

Given('a lander rising through the water surface with Space held', function (this: SimWorld) {
  const state = inLake(newMission({ level: { wind: 0 } }));
  const justBelow = seaOf(state) - C.WATER_LINE_OFFSET - 0.3;
  this.begin(withState(state, { lander: { y: justBelow, vy: 3 } }));
});

Given('a lander underwater with no input', function (this: SimWorld) {
  this.begin(inLake(newMission({ level: { wind: 0 } }), 5));
});

Given('a lander with {int} battery', function (this: SimWorld, battery: number) {
  this.begin(withState(inLake(newMission({ level: { wind: 0 } }), 5), { battery }));
});

Given('a lander underwater on a level with strong wind and no input', function (this: SimWorld) {
  this.begin(inLake(newMission({ level: { wind: STRONG_WIND } }), 5));
});

Given('a lander on a lake bed with {int} battery', function (this: SimWorld, battery: number) {
  this.begin(withState(inLake(newMission({ level: { wind: 0 } }), 0), { battery }));
});

Given(
  'a lander underwater falling at {int} m\\/s just above the lake bed',
  function (this: SimWorld, speed: number) {
    const state = inLake(newMission({ level: { wind: 0 } }), 0.05);
    this.begin(withState(state, { lander: { vy: -speed } }));
  },
);

When('the lander is above the surface', function (this: SimWorld) {
  const frame = input({ thrust: true });
  const line = seaOf(this.state) - C.WATER_LINE_OFFSET;
  const result = runUntil(this.state, frame, (state) => state.lander.y >= line, 5);
  this.state = stepOnce(result.state, frame).state;
});

When('it stays underwater for {int} seconds with no input', function (this: SimWorld, s: number) {
  this.advance(s);
});

When('it stays out of the water for {int} seconds', function (this: SimWorld, seconds: number) {
  this.state = parkedAt(this.state);
  this.advance(seconds);
});

When('it reaches the bottom', function (this: SimWorld) {
  const result = runUntil(this.state, NO_INPUT, (state) => state.lander.vy >= 0, 1);
  this.state = result.state;
  this.events.push(...result.events);
});

Then('battery has dropped by {int} units', function (this: SimWorld, units: number) {
  assert.ok(Math.abs(this.baseline.battery - this.state.battery - units) < 1e-6);
});

Then('fuel has not changed', function (this: SimWorld) {
  assert.equal(this.state.fuel, this.baseline.fuel);
});

Then('the active propulsion is {word}', function (this: SimWorld, propulsion: string) {
  assert.equal(this.state.propulsion, propulsion);
});

Then('fuel is being used', function (this: SimWorld) {
  assert.ok(this.state.fuel < this.initial.fuel);
});

Then('the lander has sunk', function (this: SimWorld) {
  assert.ok(this.state.lander.y < this.baseline.lander.y);
});

Then('no battery has been used', function (this: SimWorld) {
  assert.equal(this.state.battery, this.baseline.battery);
});

Then('the battery is {int}', function (this: SimWorld, battery: number) {
  assert.ok(Math.abs(this.state.battery - battery) < 1e-6, `battery=${this.state.battery}`);
});

Then('the lander has not moved horizontally', function (this: SimWorld) {
  assert.equal(this.state.lander.x, this.baseline.lander.x);
  assert.equal(this.state.lander.z, this.baseline.lander.z);
});

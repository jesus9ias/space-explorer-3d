import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  ground,
  inLake,
  input,
  newMission,
  NO_INPUT,
  run,
  runUntil,
  seaOf,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

Given('a mission on a level with a lava liquid', function (this: SimWorld) {
  const state = newMission({ level: { wind: 0, liquid: 'lava' } });
  this.begin(withState(inLake(state), { lander: { y: seaOf(state) - C.WATER_LINE_OFFSET + 1 } }));
});

When('the lander touches the lava', function (this: SimWorld) {
  const result = runUntil(this.state, NO_INPUT, (state) => state.phase === 'EXPLODING', 5);
  this.state = result.state;
  this.events.push(...result.events);
});

Given('a lander submerged in acid with {int} battery', function (this: SimWorld, battery: number) {
  const state = newMission({ level: { wind: 0, liquid: 'acid' } });
  this.begin(withState(inLake(state), { battery }));
});

Given('a mission on a level with water, with turbines not available', function (this: SimWorld) {
  const state = newMission({ level: { wind: 0, tools: [], battery: 0, laser: 0 } });
  this.begin(withState(inLake(state), { lander: { y: seaOf(state) - C.WATER_LINE_OFFSET + 0.5 } }));
});

When('the lander enters the water', function (this: SimWorld) {
  const line = seaOf(this.state) - C.WATER_LINE_OFFSET;
  const result = runUntil(this.state, NO_INPUT, (state) => state.lander.y < line, 5);
  this.state = result.state;
});

Then("the player's input gives no propulsion", function (this: SimWorld) {
  const before = this.state;
  const { state } = run(before, input({ thrust: true, moveX: 1 }), 1);
  assert.equal(state.propulsion, null);
  assert.equal(state.fuel, before.fuel);
  assert.equal(state.lander.vx, 0);
  assert.ok(state.lander.y < before.lander.y, 'the lander should sink');
  this.state = state;
});

Then(
  '{int} seconds after reaching the bed the mission state is FAILED',
  function (this: SimWorld, seconds: number) {
    const onBed = (state: typeof this.state) =>
      state.lander.y <= ground(state, state.lander.x, state.lander.z);
    const atBed = runUntil(this.state, NO_INPUT, onBed, 120).state;
    assert.equal(atBed.phase, 'SURFACE');
    // The step that reaches the bed already counts toward the timeout.
    assert.equal(run(atBed, NO_INPUT, seconds - 2 / 60).state.phase, 'SURFACE');
    assert.equal(run(atBed, NO_INPUT, seconds).state.phase, 'FAILED');
  },
);

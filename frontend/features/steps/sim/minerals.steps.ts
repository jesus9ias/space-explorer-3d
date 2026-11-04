import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { compass } from '../../../src/core/tools/tools';
import { buildPatchHeights, groundY } from '../../../src/core/terrain/terrain';
import {
  eventsOfType,
  ground,
  highGround,
  inAir,
  inLake,
  input,
  mineralAt,
  newMission,
  NO_INPUT,
  parkedAt,
  runUntil,
  withMinerals,
  withState,
} from '../../support/mission-builder';
import { FIXTURE_LAKE } from '../../support/fixture-level';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const PRESS_Q = input({ radarPressed: true });
const HOLD_E = input({ laser: true });
const calm = () => newMission({ level: { wind: 0 } });

Given('a surface mineral {int} metres from the lander', function (this: SimWorld, d: number) {
  const state = parkedAt(calm());
  this.begin(withMinerals(state, [mineralAt(state, 'surface', d, 0)]));
});

Given('a lander flying through a surface mineral', function (this: SimWorld) {
  const state = parkedAt(calm());
  const mineral = mineralAt(state, 'surface', 10, 0);
  this.begin(
    withState(withMinerals(state, [mineral]), {
      lander: { x: 4, y: mineral.y, z: 0, vx: 15, vy: 3, parked: false },
    }),
  );
});

Given(
  'a lander on a lake bed {int} metres from an underwater mineral',
  function (this: SimWorld, d: number) {
    const state = inLake(calm(), 0);
    const { x, z } = FIXTURE_LAKE;
    const mineral = { ...mineralAt(state, 'underwater', x + d, z), y: state.lander.y + 0.5 };
    this.begin(withMinerals(state, [mineral]));
  },
);

Given(
  'a parked lander directly above a buried mineral that is not exposed',
  function (this: SimWorld) {
    const state = parkedAt(calm());
    this.begin(withMinerals(state, [mineralAt(state, 'buried', 0, 0)]));
  },
);

Given('a parked lander directly above a buried mineral', function (this: SimWorld) {
  const state = parkedAt(calm());
  this.begin(withMinerals(state, [mineralAt(state, 'buried', 0, 0)]));
});

Given('a level whose only remaining mineral is buried and not detected', function (this: SimWorld) {
  const state = parkedAt(calm());
  this.begin(withMinerals(state, [mineralAt(state, 'buried', 60, 0)]));
});

Given('a buried mineral {int} metres from the lander', function (this: SimWorld, d: number) {
  const state = parkedAt(calm());
  this.begin(withMinerals(state, [mineralAt(state, 'buried', d, 0)]));
});

Given('the player has just used the radar', function (this: SimWorld) {
  const state = parkedAt(calm());
  this.begin(withMinerals(state, [mineralAt(state, 'buried', 30, 0)]));
  this.stepOnce(PRESS_Q);
  this.events = [];
});

Given('a lander in the air with laser charge', function (this: SimWorld) {
  this.begin(inAir(calm()));
});

Given('a parked lander with {int} seconds of laser charge', function (this: SimWorld, s: number) {
  this.begin(withState(parkedAt(calm()), { laser: s }));
});

Given('a parked lander over a crater', function (this: SimWorld) {
  this.begin(parkedAt(calm()));
  this.advance(1, HOLD_E);
  this.events = [];
});

Given(
  'a parked lander far from any buried mineral with {int} seconds of laser charge',
  function (this: SimWorld, s: number) {
    // On high ground: 7 seconds of digging would otherwise reach the water line.
    const start = calm();
    const { x, z } = highGround(start, 12);
    const state = withState(parkedAt(start, x, z), { laser: s });
    this.begin(withMinerals(state, [mineralAt(state, 'buried', x + 60, z)]));
  },
);

Given('a crater at a known point', function (this: SimWorld) {
  this.begin(parkedAt(calm()));
  this.advance(1, HOLD_E);
  const { x, z } = this.state.lander;
  this.groundBefore = ground(this.state, x, z);
});

Given('a level whose minerals include a buried one', function () {
  // The fixture level has a buried mineral and provides the laser.
});

When('one step passes', function (this: SimWorld) {
  this.stepOnce();
});

When('it comes within the contact radius', function (this: SimWorld) {
  const result = runUntil(this.state, NO_INPUT, (state) => state.minerals[0]!.collected, 1);
  this.state = result.state;
  this.events.push(...result.events);
});

When('{int} second passes', function (this: SimWorld, seconds: number) {
  this.advance(seconds);
});

When('the player presses Q', function (this: SimWorld) {
  this.stepOnce(PRESS_Q);
});

When('the player presses Q again within {float} seconds', function (this: SimWorld, s: number) {
  this.advance(s - 0.1);
  this.stepOnce(PRESS_Q);
});

When('the player holds E for {int} second(s)', function (this: SimWorld, seconds: number) {
  this.advance(seconds, HOLD_E);
});

When('the player digs again without moving', function (this: SimWorld) {
  this.advance(1, HOLD_E);
});

When('the player holds E until the mineral is exposed', function (this: SimWorld) {
  const result = runUntil(this.state, HOLD_E, (state) => state.minerals[0]!.exposed, 5);
  this.state = result.state;
  this.events.push(...result.events);
});

When('the terrain patch regenerates', function (this: SimWorld) {
  const { lander, params, craters } = this.state;
  buildPatchHeights(params.level, craters, lander.x + 100, lander.z - 50, 400, 180);
});

When('a mission starts with no unlocked tools', function (this: SimWorld) {
  this.begin(newMission({ unlockedTools: [] }));
});

Then('the mineral is in cargo', function (this: SimWorld) {
  assert.equal(this.state.minerals[0]!.collected, true);
});

Then('the mineral is not in cargo', function (this: SimWorld) {
  assert.equal(this.state.minerals[0]!.collected, false);
});

Then('a MineralCollected event is emitted', function (this: SimWorld) {
  assert.equal(eventsOfType(this.events, 'MineralCollected').length, 1);
});

Then('the compass shows {string}', function (this: SimWorld, text: string) {
  assert.equal(text, 'use radar');
  assert.deepEqual(compass(this.state), { kind: 'use-radar' });
});

Then('a radar event reports about {int} metres', function (this: SimWorld, metres: number) {
  const [pulse] = eventsOfType(this.events, 'RadarPulse');
  assert.ok(pulse?.result === 'distance');
  assert.equal(pulse.distance, metres);
});

Then('the mineral is not detected', function (this: SimWorld) {
  assert.equal(this.state.minerals[0]!.detected, false);
});

Then('the mineral is detected', function (this: SimWorld) {
  assert.equal(this.state.minerals[0]!.detected, true);
});

Then('a beacon shows for {int} seconds', function (this: SimWorld, seconds: number) {
  assert.equal(this.state.minerals[0]!.beaconTime, seconds);
});

Then('the compass points at the mineral', function (this: SimWorld) {
  const reading = compass(this.state);
  assert.ok(reading?.kind === 'mineral');
  assert.equal(reading.id, this.state.minerals[0]!.id);
});

Then('no new pulse is emitted', function (this: SimWorld) {
  assert.deepEqual(eventsOfType(this.events, 'RadarPulse'), []);
});

Then('no crater exists', function (this: SimWorld) {
  assert.deepEqual(this.state.craters, []);
});

Then('the laser charge has not changed', function (this: SimWorld) {
  assert.equal(this.state.laser, this.baseline.laser);
});

Then('a crater {int} metres deep exists under the lander', function (this: SimWorld, m: number) {
  assert.equal(this.state.craters.length, 1);
  assert.ok(Math.abs(this.state.craters[0]!.depth - m) < 1e-6);
});

Then('the laser charge is {int} seconds', function (this: SimWorld, seconds: number) {
  assert.ok(Math.abs(this.state.laser - seconds) < 1e-6, `laser=${this.state.laser}`);
});

Then('the laser charge is {int}', function (this: SimWorld, charge: number) {
  assert.equal(this.state.laser, charge);
});

Then('the lander has followed the floor down', function (this: SimWorld) {
  const { x, y, z } = this.state.lander;
  assert.ok(y < this.baseline.lander.y);
  assert.equal(y, ground(this.state, x, z));
});

Then('the same crater gets deeper', function (this: SimWorld) {
  assert.ok(this.state.craters[0]!.depth > this.baseline.craters[0]!.depth);
});

Then('no new crater is created', function (this: SimWorld) {
  assert.equal(this.state.craters.length, this.baseline.craters.length);
});

Then('a MineralExposed event is emitted', function (this: SimWorld) {
  assert.equal(eventsOfType(this.events, 'MineralExposed').length, 1);
});

Then('the mineral is in cargo by contact', function (this: SimWorld) {
  assert.equal(this.state.minerals[0]!.collected, true);
});

Then('the mineral is not exposed', function (this: SimWorld) {
  assert.equal(this.state.minerals[0]!.exposed, false);
});

Then('the ground height at that point is unchanged', function (this: SimWorld) {
  const { lander, params, craters } = this.state;
  assert.equal(groundY(params.level, craters, lander.x, lander.z), this.groundBefore);
});

Then('the laser is available', function (this: SimWorld) {
  assert.ok(this.state.params.tools.includes('laser'));
  assert.equal(this.state.laser, C.UNLOCKED_LASER);
});

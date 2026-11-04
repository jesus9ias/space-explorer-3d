import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { missionResult } from '../../../src/core/mission/escape';
import type { MissionState } from '../../../src/core/mission/types';
import {
  eventsOfType,
  inAir,
  input,
  mineralAt,
  newMission,
  parkedAt,
  run,
  runUntil,
  withMinerals,
  withState,
} from '../../support/mission-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const THRUST = input({ thrust: true });
const calm = () => newMission({ level: { wind: 0 } });

const isOver = (state: MissionState) => ['COMPLETE', 'ABORTED', 'FAILED'].includes(state.phase);

const collected = (state: MissionState, count = state.minerals.length) =>
  withState(state, {
    minerals: state.minerals.map((mineral, index) => ({ ...mineral, collected: index < count })),
  });

function climbing(state: MissionState, below: number): MissionState {
  return withState(state, {
    escapeArmed: true,
    lander: { x: 0, y: C.START_ALTITUDE - below, z: 0, vx: 0, vy: 30, vz: 0, parked: false },
  });
}

Given('a mission in SURFACE with one required mineral left', function (this: SimWorld) {
  const state = parkedAt(calm());
  this.begin(withMinerals(state, [mineralAt(state, 'surface', 10, 0)]));
});

Given('a mission in ESCAPE', function (this: SimWorld) {
  this.begin(climbing(collected(inAir(calm(), 10, 'ESCAPE')), 50));
});

Given(
  'a mission in SURFACE with {int} of {int} minerals in cargo',
  function (this: SimWorld, inCargo: number, total: number) {
    const fixture = calm();
    const level = {
      ...fixture.params.level,
      minerals: fixture.params.level.minerals.slice(0, total),
    };
    const state = newMission({ level });
    this.begin(climbing(collected(inAir(state, 10, 'SURFACE'), inCargo), 50));
  },
);

Given('a mission that has just entered DESCENT', function (this: SimWorld) {
  const state = inAir(calm());
  this.begin(withState(state, { lander: { y: C.START_ALTITUDE - 20, vy: -10 } }));
});

Given(
  'a mission in DESCENT that has dropped {int} metres below the start altitude',
  function (this: SimWorld, metres: number) {
    const state = withState(inAir(calm()), { lander: { y: C.START_ALTITUDE - metres - 1, vy: 0 } });
    this.begin(state);
    this.advance(1 / 60);
  },
);

Given('a mission in SURFACE with minerals missing', function (this: SimWorld) {
  this.begin(climbing(inAir(calm(), 10, 'SURFACE'), 400));
});

Given(
  'a mission with all required minerals and an uncollected optional item',
  function (this: SimWorld) {
    const items = [
      { id: 'i', moduleId: 'gyro' as const, type: 'surface' as const, x: 90, z: 90, requires: [] },
    ];
    const state = newMission({ level: { wind: 0, items } });
    this.begin(climbing(collected(inAir(state, 10, 'ESCAPE')), 50));
  },
);

Given('a mission in SURFACE with {int} HP', function (this: SimWorld, hp: number) {
  this.begin(withState(inAir(calm(), 0.01, 'SURFACE'), { hp, lander: { vy: -18 } }));
});

When('the mineral is collected', function (this: SimWorld) {
  const [mineral] = this.state.minerals;
  this.state = withState(this.state, { lander: { x: mineral!.x - 2 } });
  this.stepOnce();
});

When('the lander reaches the escape altitude', function (this: SimWorld) {
  const result = runUntil(this.state, THRUST, isOver, 60);
  this.state = result.state;
  this.events.push(...result.events);
});

When(
  'the player holds Space for {int} seconds and rises above the start altitude',
  function (this: SimWorld, seconds: number) {
    this.advance(seconds, THRUST);
    assert.ok(this.state.lander.y > C.START_ALTITUDE, `y=${this.state.lander.y}`);
  },
);

When('the lander climbs back to the start altitude', function (this: SimWorld) {
  const result = runUntil(this.state, THRUST, isOver, 60);
  this.state = result.state;
  this.events.push(...result.events);
});

When(
  'the lander climbs within {int} metres of the escape altitude',
  function (this: SimWorld, margin: number) {
    const start = climbing(this.state, margin + 100);
    const result = runUntil(
      start,
      THRUST,
      (state) => state.lander.y > C.START_ALTITUDE - margin + 10,
      60,
    );
    this.state = result.state;
    this.events.push(...result.events);
  },
);

When('the lander takes damage from an asteroid', function (this: SimWorld) {
  const { state } = this;
  const [first, ...rest] = state.orbit.asteroids;
  const onTop = { ...first!, x: -0.5, y: C.LANDER_CENTER_HEIGHT, z: 0 };
  this.state = withState(state, { orbit: { ...state.orbit, asteroids: [onTop, ...rest] } });
  this.stepOnce();
});

When('the lander takes damage from a pirate', function (this: SimWorld) {
  const { state } = this;
  const [first, ...rest] = state.orbit.pirates;
  const onTop = {
    ...first!,
    active: true,
    x: -0.5,
    y: C.LANDER_CENTER_HEIGHT,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  };
  this.state = withState(state, { orbit: { ...state.orbit, pirates: [onTop, ...rest] } });
  this.stepOnce();
});

When('the lander takes damage from hard landing', function (this: SimWorld) {
  this.stepOnce();
});

When('the stranded timeout passes', function (this: SimWorld) {
  this.advance(C.STRANDED_TIMEOUT);
});

Then(
  'the result reports {int} of {int} minerals',
  function (this: SimWorld, inCargo: number, total: number) {
    assert.deepEqual(missionResult(this.state), { collected: inCargo, required: total });
  },
);

Then('the mission state is still {word}', function (this: SimWorld, phase: string) {
  assert.equal(this.state.phase, phase);
});

Then('an early-escape warning event reports the metres left', function (this: SimWorld) {
  const warnings = eventsOfType(this.events, 'EscapeWarning');
  assert.ok(warnings.length > 0);
  for (const warning of warnings) {
    assert.ok(warning.metresLeft > 0 && warning.metresLeft <= C.ESCAPE_WARN_MARGIN);
  }
});

Then('no early-escape warning is emitted', function (this: SimWorld) {
  assert.deepEqual(eventsOfType(this.events, 'EscapeWarning'), []);
});

Then(
  'after {float} seconds the mission state is {word}',
  function (this: SimWorld, seconds: number, phase: string) {
    assert.equal(run(this.state, input({}), seconds).state.phase, phase);
  },
);

Then('no Exploded event was emitted', function (this: SimWorld) {
  assert.deepEqual(eventsOfType(this.events, 'Exploded'), []);
});

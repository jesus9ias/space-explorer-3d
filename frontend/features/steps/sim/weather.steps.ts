import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { levelById } from '../../../src/content/levels';
import { windAt } from '../../../src/core/flight/flight';
import { createMission, step } from '../../../src/core/mission/mission';
import type { MissionState } from '../../../src/core/mission/types';
import { effectiveRadarRadius } from '../../../src/core/weather/weather';
import { applyLoadout } from '../../../src/meta/loadout';
import { createNewSave } from '../../../src/meta/save';
import { TEST_COMBAT } from '../../support/combat-builder';
import {
  DT,
  eventsOfType,
  ground,
  inAir,
  inLake,
  input,
  mineralAt,
  NO_INPUT,
  parkedAt,
  stepOnce,
  withMinerals,
  withState,
} from '../../support/mission-builder';
import { newWeatherMission, warningAt, withWeather } from '../../support/weather-builder';
import { TEST_CONSTANTS as C } from '../../support/test-constants';
import type { SimWorld } from './world';

const W = TEST_COMBAT;
let strikePoint = { x: 0, z: 0 };

/** Strike times and places of one run of a real level, parked with no input. */
function strikesOf(levelId: number, orbitSeed: number): { time: number; x: number; z: number }[] {
  const save = createNewSave({ language: 'en', theme: 'dark' });
  const level = levelById(levelId);
  let state: MissionState = parkedAt(
    createMission(applyLoadout(level, [], save.tools, C), {
      orbitSeed,
      collectedItems: [],
      constants: C,
      combat: W,
    }),
  );
  const strikes: { time: number; x: number; z: number }[] = [];
  for (let i = 0; i < 45 * 60; i++) {
    const result = step(state, NO_INPUT, DT);
    state = result.state;
    for (const event of result.events) {
      if (event.type === 'LightningStrike') {
        strikes.push({ time: state.time, x: event.x, z: event.z });
      }
    }
    if (state.phase === 'FAILED') break;
  }
  return strikes;
}

// WEA-01

Given(
  'level {int} played twice with the same inputs on the planet and different orbit seeds',
  function (this: SimWorld, levelId: number) {
    const first = strikesOf(levelId, 1);
    const second = strikesOf(levelId, 2);
    assert.ok(first.length > 0, 'the level strikes at least once');
    this.strikes = [first, second];
  },
);

Then('the lightning strikes fall at the same times and places', function (this: SimWorld) {
  const [first, second] = this.strikes!;
  assert.deepEqual(first, second);
});

// WEA-02

Given("a lightning strike chosen at the lander's position", function (this: SimWorld) {
  const base = parkedAt(newWeatherMission({ lightning: { interval: [10, 16] } }));
  const { lander } = base;
  strikePoint = { x: lander.x, z: lander.z };
  this.begin(
    withWeather(base, {
      lightning: { nextIn: 999, warning: warningAt(lander.x, lander.z, W.LIGHTNING_WARNING) },
    }),
  );
});

Then(
  'a warning lasts {float} seconds before the bolt falls',
  function (this: SimWorld, seconds: number) {
    assert.equal(seconds, W.LIGHTNING_WARNING);
    this.advance(seconds - 2 * DT);
    assert.equal(eventsOfType(this.events, 'LightningStrike').length, 0);
    assert.ok(this.state.weather.lightning?.warning, 'the warning is still shown');
    this.advance(3 * DT);
    const strikes = eventsOfType(this.events, 'LightningStrike');
    assert.equal(strikes.length, 1);
    assert.ok(Math.abs(strikes[0]!.x - strikePoint.x) < 1e-9);
    assert.ok(Math.abs(strikes[0]!.z - strikePoint.z) < 1e-9);
  },
);

// WEA-03

Given('a parked lander within {int} metres of a strike point', function (this: SimWorld) {
  const base = parkedAt(newWeatherMission({ lightning: { interval: [10, 16] } }));
  strikePoint = { x: base.lander.x + 4, z: base.lander.z };
  this.begin(
    withWeather(base, {
      lightning: { nextIn: 999, warning: warningAt(strikePoint.x, strikePoint.z, DT) },
    }),
  );
});

When('the bolt falls', function (this: SimWorld) {
  this.stepOnce();
  assert.equal(eventsOfType(this.events, 'LightningStrike').length, 1);
});

Then('the engine fault lasts {int} seconds', function (this: SimWorld, seconds: number) {
  assert.equal(seconds, W.ENGINE_FAULT_TIME);
  assert.ok(Math.abs(this.state.weather.faultTime - W.ENGINE_FAULT_TIME) < 1e-9);
  this.advance(W.ENGINE_FAULT_TIME);
  assert.equal(this.state.weather.faultTime, 0);
});

Then('thrust is halved and sideways thrust does nothing', function (this: SimWorld) {
  const faulty = withWeather(inAir(this.state, 30, 'SURFACE'), {
    faultTime: W.ENGINE_FAULT_TIME,
    lightning: { nextIn: 999, warning: null },
  });

  const thrusted = stepOnce(faulty, input({ thrust: true })).state;
  const gravity = C.BASE_GRAVITY * thrusted.params.level.gravity;
  const expectedVy = (-gravity + C.THRUST * W.ENGINE_FAULT_THRUST) * DT;
  assert.ok(Math.abs(thrusted.lander.vy - expectedVy) < 1e-6);

  const steered = stepOnce(faulty, input({ moveX: 1 })).state;
  assert.ok(Math.abs(steered.lander.vx - steered.wind.x * DT) < 1e-6);
  assert.equal(steered.fuel, faulty.fuel);
});

// WEA-04

Given('a lander with an engine fault', function (this: SimWorld) {
  const base = parkedAt(newWeatherMission({ lightning: { interval: [10, 16] } }));
  this.begin(withWeather(base, { faultTime: 3, lightning: { nextIn: 999, warning: null } }));
});

When('another bolt falls within {int} metres', function (this: SimWorld) {
  const { lander } = this.state;
  this.begin(
    withWeather(this.state, {
      lightning: { nextIn: 999, warning: warningAt(lander.x + 4, lander.z, DT) },
    }),
  );
  this.stepOnce();
});

Then('the lander loses 1 HP', function (this: SimWorld) {
  assert.equal(this.state.hp, C.START_HP - 1);
});

Then('the fault starts again', function (this: SimWorld) {
  assert.ok(Math.abs(this.state.weather.faultTime - W.ENGINE_FAULT_TIME) < 1e-9);
});

// WEA-05

Given('a lander under water within {int} metres of a strike point', function (this: SimWorld) {
  const lake = inLake(newWeatherMission({ lightning: { interval: [10, 16] } }), 1);
  const { lander } = lake;
  this.begin(
    withWeather(lake, {
      lightning: { nextIn: 999, warning: warningAt(lander.x + 4, lander.z, DT) },
    }),
  );
});

Then('there is no engine fault', function (this: SimWorld) {
  assert.equal(this.state.weather.faultTime, 0);
  assert.equal(this.state.hp, C.START_HP);
});

// WEA-06

Given('a level with gusts of strength {int}', function (this: SimWorld, strength: number) {
  const gusts = { strength, interval: [5, 8] as [number, number], duration: 2 };
  this.begin(inAir(newWeatherMission({ gusts }), 100));
});

When('a gust is at its peak', function (this: SimWorld) {
  const duration = this.state.params.level.weather!.gusts!.duration;
  this.begin(withWeather(this.state, { gust: { nextIn: 0, elapsed: duration / 2, active: true } }));
  this.stepOnce();
});

Then('the wind is {int} stronger along its direction', function (this: SimWorld, extra: number) {
  const base = windAt(this.state.params.level, this.state.time, this.state.params.windFactor);
  const baseStrength = Math.hypot(base.x, base.z);
  const strength = Math.hypot(this.state.wind.x, this.state.wind.z);
  assert.ok(Math.abs(strength - (baseStrength + extra)) < 0.01);
  const dot = (base.x * this.state.wind.x + base.z * this.state.wind.z) / (baseStrength * strength);
  assert.ok(dot > 0.9999, 'the gust blows along the wind');
});

// WEA-07

Given('a level with an ion storm', function (this: SimWorld) {
  this.begin(parkedAt(newWeatherMission({ ionStorm: true })));
});

When(
  'the player pulses the radar out of range of a buried mineral {int} metres away',
  function (this: SimWorld, metres: number) {
    const { lander } = this.state;
    const buried = mineralAt(this.state, 'buried', lander.x + metres, lander.z);
    this.begin(withMinerals(this.state, [buried]));
    this.stepOnce(input({ radarPressed: true }));
  },
);

Then('the radar radius is {int} metres', function (this: SimWorld, metres: number) {
  assert.equal(effectiveRadarRadius(this.state), metres);
});

Then('the distance reads {int} metres', function (this: SimWorld, metres: number) {
  const pulses = eventsOfType(this.events, 'RadarPulse');
  assert.equal(pulses.length, 1);
  assert.equal(pulses[0]!.result, 'distance');
  if (pulses[0]!.result === 'distance') assert.equal(pulses[0]!.distance, metres);
});

// WEA-08

Given('a night level and a lander out of water with a half battery', function (this: SimWorld) {
  const base = parkedAt(newWeatherMission({ night: true }));
  this.begin(withState(base, { battery: base.params.battery / 2 }));
});

Then('the battery is unchanged', function (this: SimWorld) {
  assert.equal(this.state.battery, this.initial.battery);
});

// WEA-09

Given(
  "a parked lander {int} metres from a meteor's point",
  function (this: SimWorld, metres: number) {
    const base = parkedAt(newWeatherMission({ meteors: { interval: [10, 16] } }));
    strikePoint = { x: base.lander.x + metres, z: base.lander.z };
    this.groundBefore = ground(base, strikePoint.x, strikePoint.z);
    this.begin(
      withWeather(base, {
        meteors: { nextIn: 999, warning: warningAt(strikePoint.x, strikePoint.z, DT) },
      }),
    );
  },
);

When('it lands', function (this: SimWorld) {
  this.stepOnce();
  assert.equal(eventsOfType(this.events, 'MeteorImpact').length, 1);
});

Then('a crater {int} metres deep is at the point', function (this: SimWorld, depth: number) {
  assert.equal(depth, W.METEOR_CRATER_DEPTH);
  const after = ground(this.state, strikePoint.x, strikePoint.z);
  assert.ok(Math.abs(this.groundBefore! - after - depth) < 1e-9);
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_COMBAT } from '../../../../features/support/combat-builder';
import {
  DT,
  eventsOfType,
  inLake,
  inOrbit,
  input,
  mineralAt,
  NO_INPUT,
  parkedAt,
  run,
  stepOnce,
  withMinerals,
  withState,
} from '../../../../features/support/mission-builder';
import {
  newWeatherMission,
  warningAt,
  withWeather,
} from '../../../../features/support/weather-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import type { GameEvent } from '../../mission/events';
import type { MissionState } from '../../mission/types';
import { groundY } from '../../terrain/terrain';
import { effectiveRadarRadius, radarRounding } from '../weather';

const W = TEST_COMBAT;

const LIGHTNING = { lightning: { interval: [10, 16] as [number, number] } };
const METEORS = { meteors: { interval: [10, 16] as [number, number] } };

/** A parked mission whose next bolt falls at the given point on the next step. */
function boltAbout(at: { dx: number; dz: number }, start = parkedAt(newWeatherMission(LIGHTNING))) {
  const { lander } = start;
  return withWeather(start, {
    lightning: { nextIn: 999, warning: warningAt(lander.x + at.dx, lander.z + at.dz, DT) },
  });
}

function strikeLog(state: MissionState, seconds: number): { t: number; x: number; z: number }[] {
  let current = state;
  const log: { t: number; x: number; z: number }[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const result = run(current, NO_INPUT, DT);
    current = result.state;
    const strikes: GameEvent[] = [
      ...eventsOfType(result.events, 'LightningStrike'),
      ...eventsOfType(result.events, 'MeteorImpact'),
    ];
    for (const strike of strikes) {
      if ('x' in strike && 'z' in strike) log.push({ t: current.time, x: strike.x, z: strike.z });
    }
  }
  return log;
}

describe('T-WEA: determinism (spec 18.4)', () => {
  it('draws the same strikes from the same level seed, whatever the orbit seed', () => {
    const weather = { ...LIGHTNING, ...METEORS };
    const first = parkedAt(newWeatherMission(weather));
    const second = parkedAt(withState(newWeatherMission(weather), { rng: { state: 987654321 } }));
    const a = strikeLog(first, 40);
    expect(a.length).toBeGreaterThan(0);
    expect(strikeLog(second, 40)).toEqual(a);
  });

  it('does not advance in orbit', () => {
    const state = inOrbit(newWeatherMission(LIGHTNING));
    const after = run(state, NO_INPUT, 20).state;
    expect(after.weather).toEqual(state.weather);
  });
});

describe('T-WEA: warning, radius and fault at their boundaries (spec 18.4)', () => {
  it('holds the warning until its time runs out', () => {
    const { lander } = parkedAt(newWeatherMission(LIGHTNING));
    const state = withWeather(parkedAt(newWeatherMission(LIGHTNING)), {
      lightning: { nextIn: 999, warning: warningAt(lander.x, lander.z, W.LIGHTNING_WARNING) },
    });
    const early = run(state, NO_INPUT, W.LIGHTNING_WARNING - 2 * DT);
    expect(eventsOfType(early.events, 'LightningStrike')).toHaveLength(0);
    const done = run(early.state, NO_INPUT, 3 * DT);
    expect(eventsOfType(done.events, 'LightningStrike')).toHaveLength(1);
  });

  it('faults a lander just inside the radius and spares one at it', () => {
    const inside = stepOnce(boltAbout({ dx: W.LIGHTNING_RADIUS - 0.01, dz: 0 })).state;
    expect(inside.weather.faultTime).toBeCloseTo(W.ENGINE_FAULT_TIME, 9);
    const at = stepOnce(boltAbout({ dx: W.LIGHTNING_RADIUS, dz: 0 })).state;
    expect(at.weather.faultTime).toBe(0);
  });

  it('measures the radius horizontally', () => {
    // The strike point is on the ground, the lander's center above it: only x and z count.
    const hit = stepOnce(boltAbout({ dx: 0, dz: 0 })).state;
    expect(hit.weather.faultTime).toBeCloseTo(W.ENGINE_FAULT_TIME, 9);
  });

  it('ends the fault after exactly its time', () => {
    const faulty = withWeather(parkedAt(newWeatherMission(LIGHTNING)), {
      faultTime: W.ENGINE_FAULT_TIME,
      lightning: { nextIn: 999, warning: null },
    });
    const almost = run(faulty, NO_INPUT, W.ENGINE_FAULT_TIME - DT).state;
    expect(almost.weather.faultTime).toBeGreaterThan(0);
    expect(run(almost, NO_INPUT, DT).state.weather.faultTime).toBe(0);
  });

  it('spares the HP of a strike during a fault while invulnerable, but restarts it', () => {
    const faulty = withState(boltAbout({ dx: 0, dz: 0 }), { invulnerable: 5 });
    const struck = stepOnce(withWeather(faulty, { ...faulty.weather, faultTime: 2 })).state;
    expect(struck.hp).toBe(C.START_HP);
    expect(struck.weather.faultTime).toBeCloseTo(W.ENGINE_FAULT_TIME, 9);
  });

  it('never strikes a lander under water', () => {
    const lake = inLake(newWeatherMission(LIGHTNING), 1);
    const { lander } = lake;
    const state = withWeather(lake, {
      faultTime: 2,
      lightning: { nextIn: 999, warning: warningAt(lander.x, lander.z, DT) },
    });
    const struck = stepOnce(state);
    expect(eventsOfType(struck.events, 'LightningStrike')[0]?.hit).toBe(false);
    expect(struck.state.hp).toBe(C.START_HP);
  });
});

describe('T-WEA: gust envelope (spec 18.4)', () => {
  const GUSTS = { gusts: { strength: 6, interval: [5, 8] as [number, number], duration: 2 } };

  function windAfter(elapsed: number, active = true): number {
    const base = parkedAt(newWeatherMission(GUSTS));
    const state = withWeather(withState(base, { lander: { parked: false, vy: 2 } }), {
      gust: { nextIn: 999, elapsed, active },
    });
    const { wind } = stepOnce(state).state;
    return Math.hypot(wind.x, wind.z);
  }

  it('rises and falls as a sine over its duration', () => {
    const calm = windAfter(0, false);
    expect(windAfter(0)).toBeCloseTo(calm, 1);
    expect(windAfter(1)).toBeCloseTo(calm + 6, 1);
    expect(windAfter(0.5)).toBeCloseTo(calm + 6 * Math.SQRT1_2, 1);
    expect(Math.abs(windAfter(2 - DT / 2) - calm)).toBeLessThan(0.1);
  });
});

describe('T-WEA: ion radar (spec 18.4)', () => {
  it('shrinks the radius and coarsens the rounding', () => {
    const stormy = parkedAt(newWeatherMission({ ionStorm: true }));
    expect(effectiveRadarRadius(stormy)).toBe(C.RADAR_RADIUS * W.ION_RADAR_FACTOR);
    expect(radarRounding(stormy)).toBe(W.ION_ROUNDING);
    const clear = parkedAt(newWeatherMission(undefined));
    expect(effectiveRadarRadius(clear)).toBe(C.RADAR_RADIUS);
    expect(radarRounding(clear)).toBe(C.RADAR_ROUNDING);
  });

  it('rounds an out-of-range distance to the coarse step', () => {
    const stormy = parkedAt(newWeatherMission({ ionStorm: true }));
    const buried = mineralAt(stormy, 'buried', stormy.lander.x + 137, stormy.lander.z);
    const pulsed = stepOnce(withMinerals(stormy, [buried]), input({ radarPressed: true }));
    const pulse = eventsOfType(pulsed.events, 'RadarPulse')[0]!;
    expect(pulse.result).toBe('distance');
    if (pulse.result === 'distance') expect(pulse.distance).toBe(150);
  });

  it('still finds a mineral inside the shrunken radius', () => {
    const stormy = parkedAt(newWeatherMission({ ionStorm: true }));
    const buried = mineralAt(stormy, 'buried', stormy.lander.x + 25, stormy.lander.z);
    const pulsed = stepOnce(withMinerals(stormy, [buried]), input({ radarPressed: true }));
    expect(eventsOfType(pulsed.events, 'RadarPulse')[0]!.result).toBe('found');
  });
});

describe('T-WEA: night (spec 18.4)', () => {
  it('charges no battery on the night side', () => {
    const night = parkedAt(newWeatherMission({ night: true }));
    const half = withState(night, { battery: night.params.battery / 2 });
    expect(run(half, NO_INPUT, 5).state.battery).toBe(half.battery);
  });

  it('still charges by day', () => {
    const day = parkedAt(newWeatherMission(undefined));
    const half = withState(day, { battery: day.params.battery / 2 });
    expect(run(half, NO_INPUT, 5).state.battery).toBeGreaterThan(half.battery);
  });
});

describe('T-WEA: meteor craters (spec 18.4)', () => {
  function meteorAbout(dx: number) {
    const base = parkedAt(newWeatherMission(METEORS));
    const { lander } = base;
    return {
      state: withWeather(base, {
        meteors: { nextIn: 999, warning: warningAt(lander.x + dx, lander.z, DT) },
      }),
      point: { x: lander.x + dx, z: lander.z },
    };
  }

  it('digs its crater depth at the point and hurts within its radius', () => {
    const { state, point } = meteorAbout(4);
    const before = groundY(state.params.level, state.craters, point.x, point.z);
    const after = stepOnce(state).state;
    expect(after.hp).toBe(C.START_HP - 1);
    expect(after.invulnerable).toBeGreaterThan(0);
    const ground = groundY(after.params.level, after.craters, point.x, point.z);
    expect(before - ground).toBeCloseTo(W.METEOR_CRATER_DEPTH, 9);
  });

  it('spares a lander at its radius', () => {
    const { state } = meteorAbout(W.METEOR_RADIUS);
    expect(stepOnce(state).state.hp).toBe(C.START_HP);
  });

  it('does not expose a buried mineral by itself', () => {
    const { state, point } = meteorAbout(20);
    const buried = mineralAt(state, 'buried', point.x, point.z);
    const after = stepOnce(withMinerals(state, [buried])).state;
    // The crater is shallower than the burial depth minus the expose margin (spec 5.4).
    expect(after.minerals[0]!.exposed).toBe(false);
  });
});

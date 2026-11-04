// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  eventsOfType,
  ground,
  inAir,
  input,
  mineralAt,
  newMission,
  NO_INPUT,
  parkedAt,
  run,
  stepOnce,
  withMinerals,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { compass, roundDistance } from '../tools';

const PRESS_Q = input({ radarPressed: true });
const HOLD_E = input({ laser: true });
const calm = () => newMission({ level: { wind: 0 } });

describe('T-TOOL: radar', () => {
  const withBuriedAt = (distance: number, options = {}) => {
    const state = parkedAt(newMission({ level: { wind: 0 }, ...options }));
    return withMinerals(state, [mineralAt(state, 'buried', distance, 0)]);
  };

  it('rounds distances to the rounding step', () => {
    expect(roundDistance(92, 10)).toBe(90);
    expect(roundDistance(95, 10)).toBe(100);
    expect(roundDistance(4, 10)).toBe(0);
  });

  it('detects a buried mineral just inside the radius, not at it', () => {
    expect(stepOnce(withBuriedAt(49.9), PRESS_Q).state.minerals[0]?.detected).toBe(true);
    expect(stepOnce(withBuriedAt(50), PRESS_Q).state.minerals[0]?.detected).toBe(false);
  });

  it('uses the radius of the mission', () => {
    const state = withBuriedAt(80, { params: { radarRadius: 90 } });
    expect(stepOnce(state, PRESS_Q).state.minerals[0]?.detected).toBe(true);
  });

  it('keeps a detection for the whole mission', () => {
    const { state } = run(stepOnce(withBuriedAt(30), PRESS_Q).state, NO_INPUT, 2);
    expect(state.minerals[0]?.detected).toBe(true);
  });

  it('reports a found result', () => {
    const [pulse] = eventsOfType(stepOnce(withBuriedAt(30), PRESS_Q).events, 'RadarPulse');
    expect(pulse).toEqual({ type: 'RadarPulse', result: 'found', count: 1 });
  });

  it('reports the distance to the nearest buried mineral when out of range', () => {
    const state = parkedAt(calm());
    const far = withMinerals(state, [
      mineralAt(state, 'buried', 200, 0, 'a'),
      mineralAt(state, 'buried', 92, 0, 'b'),
    ]);
    const [pulse] = eventsOfType(stepOnce(far, PRESS_Q).events, 'RadarPulse');
    expect(pulse).toEqual({ type: 'RadarPulse', result: 'distance', distance: 90 });
  });

  it('also shows the direction when the mission allows it', () => {
    const state = withBuriedAt(92, { params: { radarShowsDirection: true } });
    const [pulse] = eventsOfType(stepOnce(state, PRESS_Q).events, 'RadarPulse');
    expect(pulse).toMatchObject({ result: 'distance', direction: { x: 1, z: 0 } });
  });

  it('reports no signal with no buried mineral left', () => {
    const state = parkedAt(calm());
    const surface = withMinerals(state, [mineralAt(state, 'surface', 60, 0)]);
    const [pulse] = eventsOfType(stepOnce(surface, PRESS_Q).events, 'RadarPulse');
    expect(pulse).toEqual({ type: 'RadarPulse', result: 'no-signal' });
  });

  it('allows a new pulse exactly when the cooldown ends', () => {
    const used = stepOnce(withBuriedAt(30), PRESS_Q).state;
    const waited = run(used, NO_INPUT, C.RADAR_COOLDOWN - 1 / 60).state;
    expect(eventsOfType(stepOnce(waited, PRESS_Q).events, 'RadarPulse')).toHaveLength(1);
  });

  it('counts the beacon down', () => {
    const used = stepOnce(withBuriedAt(30), PRESS_Q).state;
    expect(used.minerals[0]?.beaconTime).toBe(C.BEACON_TIME);
    expect(run(used, NO_INPUT, C.BEACON_TIME).state.minerals[0]?.beaconTime).toBe(0);
  });

  it('does nothing in orbit or during entry', () => {
    const orbit = withState(newMission({ orbitGod: true }), { phase: 'ORBIT' });
    expect(eventsOfType(stepOnce(orbit, PRESS_Q).events, 'RadarPulse')).toEqual([]);
    const entry = inAir(calm(), 600, 'ENTRY');
    expect(eventsOfType(stepOnce(entry, PRESS_Q).events, 'RadarPulse')).toEqual([]);
  });

  it('works in the air during the descent', () => {
    const state = inAir(calm(), 40);
    const air = withMinerals(state, [mineralAt(state, 'buried', 20, 0)]);
    expect(eventsOfType(stepOnce(air, PRESS_Q).events, 'RadarPulse')).toHaveLength(1);
  });
});

describe('T-TOOL: laser', () => {
  it('digs at the dig rate and spends charge while parked', () => {
    const start = parkedAt(calm());
    const { state } = run(start, HOLD_E, 1);
    expect(state.craters).toHaveLength(1);
    expect(state.craters[0]?.depth).toBeCloseTo(C.DIG_RATE, 6);
    expect(state.laser).toBeCloseTo(start.laser - 1, 6);
  });

  it('digs only what the remaining charge allows', () => {
    const start = withState(parkedAt(calm()), { laser: 0.25 });
    const { state } = run(start, HOLD_E, 1);
    expect(state.laser).toBe(0);
    expect(state.craters[0]?.depth).toBeCloseTo(0.25 * C.DIG_RATE, 6);
  });

  it('does not dig with an empty laser', () => {
    const { state } = stepOnce(withState(parkedAt(calm()), { laser: 0 }), HOLD_E);
    expect(state.craters).toEqual([]);
    expect(state.lasing).toBe(false);
  });

  it('reports when it is firing', () => {
    expect(stepOnce(parkedAt(calm()), HOLD_E).state.lasing).toBe(true);
    expect(stepOnce(parkedAt(calm())).state.lasing).toBe(false);
  });

  it('keeps the lander on the crater floor', () => {
    const { state } = run(parkedAt(calm()), HOLD_E, 1);
    expect(state.lander.y).toBe(ground(state, state.lander.x, state.lander.z));
  });
});

describe('T-TOOL: exposure', () => {
  const buriedUnderLander = () => {
    const state = parkedAt(calm());
    return withMinerals(state, [mineralAt(state, 'buried', 0, 0)]);
  };
  const timeToExpose = (C.BURIED_DEPTH - C.EXPOSE_MARGIN) / C.DIG_RATE;

  it('is not exposed before the ground reaches the margin', () => {
    const { state } = run(buriedUnderLander(), HOLD_E, timeToExpose - 0.1);
    expect(state.minerals[0]?.exposed).toBe(false);
  });

  it('is exposed once the ground reaches the margin', () => {
    const { state, events } = run(buriedUnderLander(), HOLD_E, timeToExpose + 0.05);
    expect(state.minerals[0]?.exposed).toBe(true);
    expect(eventsOfType(events, 'MineralExposed')).toHaveLength(1);
  });

  it('exposes only the mineral whose ground dropped', () => {
    const state = parkedAt(calm());
    const two = withMinerals(state, [
      mineralAt(state, 'buried', 0, 0, 'near'),
      mineralAt(state, 'buried', 60, 0, 'far'),
    ]);
    const after = run(two, HOLD_E, timeToExpose + 0.05).state;
    expect(after.minerals.map((mineral) => mineral.exposed)).toEqual([true, false]);
  });

  it('exposes buried items the same way, and collects them only then', () => {
    const state = parkedAt(calm());
    const item = {
      id: 'i',
      moduleId: 'gyro' as const,
      type: 'buried' as const,
      requires: ['laser' as const],
      x: 0,
      y: ground(state, 0, 0) - C.BURIED_DEPTH,
      z: 0,
      exposed: false,
      collected: false,
      beaconTime: 0,
    };
    const start = withState(state, { items: [item] });
    expect(stepOnce(start).state.items[0]?.collected).toBe(false);
    const { state: dug, events } = run(start, HOLD_E, timeToExpose + 0.05);
    expect(dug.items[0]).toMatchObject({ exposed: true, collected: true });
    expect(eventsOfType(events, 'ItemExposed')).toHaveLength(1);
    expect(eventsOfType(events, 'ItemCollected')[0]?.moduleId).toBe('gyro');
  });
});

describe('T-TOOL: contact', () => {
  it('collects inside the contact radius, not outside', () => {
    const state = parkedAt(calm());
    const near = mineralAt(state, 'surface', 2, 0, 'near');
    const far = mineralAt(state, 'surface', 30, 0, 'far');
    const { minerals } = stepOnce(withMinerals(state, [near, far])).state;
    expect(minerals.map((mineral) => mineral.collected)).toEqual([true, false]);
  });

  it('collects each mineral once', () => {
    const state = parkedAt(calm());
    const start = withMinerals(state, [
      mineralAt(state, 'surface', 2, 0, 'near'),
      mineralAt(state, 'surface', 30, 0, 'far'),
    ]);
    expect(eventsOfType(run(start, NO_INPUT, 1).events, 'MineralCollected')).toHaveLength(1);
  });

  it('a radar pulse shows a beacon on items in range', () => {
    const state = parkedAt(calm());
    const item = {
      id: 'i',
      moduleId: 'gyro' as const,
      type: 'surface' as const,
      requires: [],
      x: 30,
      y: ground(state, 30, 0) + C.CRYSTAL_HEIGHT,
      z: 0,
      exposed: true,
      collected: false,
      beaconTime: 0,
    };
    const start = withState(state, { items: [item] });
    expect(stepOnce(start, PRESS_Q).state.items[0]?.beaconTime).toBe(C.BEACON_TIME);
  });
});

describe('T-TOOL: compass', () => {
  it('points at the nearest uncollected known mineral', () => {
    const state = parkedAt(calm());
    const start = withMinerals(state, [
      mineralAt(state, 'surface', 80, 0, 'far'),
      mineralAt(state, 'underwater', 0, 40, 'near'),
    ]);
    expect(compass(start)).toMatchObject({
      kind: 'mineral',
      id: 'near',
      siteType: 'underwater',
      dx: 0,
      dz: 40,
      distance: 40,
    });
  });

  it('ignores undetected buried minerals while known ones remain', () => {
    const state = parkedAt(calm());
    const start = withMinerals(state, [
      mineralAt(state, 'buried', 10, 0, 'buried'),
      mineralAt(state, 'surface', 80, 0, 'surface'),
    ]);
    expect(compass(start)).toMatchObject({ kind: 'mineral', id: 'surface' });
  });

  it('counts an exposed buried mineral as known', () => {
    const state = parkedAt(calm());
    const exposed = { ...mineralAt(state, 'buried', 10, 0, 'dug'), exposed: true };
    expect(compass(withMinerals(state, [exposed]))).toMatchObject({ kind: 'mineral', id: 'dug' });
  });

  it('asks for the radar when only undetected buried minerals remain', () => {
    const state = parkedAt(calm());
    const start = withMinerals(state, [mineralAt(state, 'buried', 10, 0)]);
    expect(compass(start)).toEqual({ kind: 'use-radar' });
  });

  it('shows the metres left in ESCAPE', () => {
    const state = withState(inAir(calm(), 10, 'ESCAPE'), {
      lander: { y: C.START_ALTITUDE - 42.5 },
    });
    expect(compass(state)).toEqual({ kind: 'escape', metresLeft: 43 });
  });
});

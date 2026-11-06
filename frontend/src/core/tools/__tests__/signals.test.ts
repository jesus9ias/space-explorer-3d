// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  eventsOfType,
  ground,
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
import { RADAR_STRONG_SIGNAL } from '../../constants';
import type { ItemState, MissionState } from '../../mission/types';
import { itemSignal } from '../tools';

const PRESS_Q = input({ radarPressed: true });

const itemAt = (state: MissionState, x: number, z = 0, id = 'i'): ItemState => ({
  id,
  moduleId: 'gyro',
  type: 'surface',
  requires: [],
  x,
  y: ground(state, x, z) + C.CRYSTAL_HEIGHT,
  z,
  exposed: true,
  collected: false,
  beaconTime: 0,
});

const parked = (options = {}) => parkedAt(newMission({ level: { wind: 0 }, ...options }));

function signalAt(distance: number, options = {}) {
  const state = parked(options);
  const start = withState(state, { items: [itemAt(state, distance)] });
  return eventsOfType(stepOnce(start, PRESS_Q).events, 'RadarPulse')[0]?.signal;
}

describe('T-TOOL: module signal of a pulse', () => {
  it('changes from weak to strong at the threshold', () => {
    expect(signalAt(RADAR_STRONG_SIGNAL)?.reading).toBe('weak');
    expect(signalAt(RADAR_STRONG_SIGNAL - 0.1)?.reading).toBe('strong');
  });

  it('changes from strong to located at the radar radius of the mission', () => {
    expect(signalAt(C.RADAR_RADIUS)?.reading).toBe('strong');
    expect(signalAt(C.RADAR_RADIUS - 0.1)?.reading).toBe('located');
    expect(signalAt(80, { params: { radarRadius: 90 } })?.reading).toBe('located');
  });

  it('gives a direction only when the mission allows it, and only out of range', () => {
    expect(signalAt(150)?.direction).toBeUndefined();
    const params = { radarShowsDirection: true };
    expect(signalAt(150, { params })?.direction).toEqual({ x: 1, z: 0 });
    expect(signalAt(30, { params })?.direction).toBeUndefined();
  });

  it('leaves the pulse with no signal when there is nothing to read', () => {
    const start = withMinerals(parked(), []);
    const [pulse] = eventsOfType(stepOnce(start, PRESS_Q).events, 'RadarPulse');
    expect(pulse).toEqual({ type: 'RadarPulse', result: 'no-signal' });
  });

  it('reads the item that is not located when another one already is', () => {
    const state = parked();
    const start = withState(state, {
      items: [{ ...itemAt(state, 20, 0, 'known'), detected: true }, itemAt(state, 0, 70, 'other')],
    });
    const [pulse] = eventsOfType(stepOnce(start, PRESS_Q).events, 'RadarPulse');
    expect(pulse?.signal?.reading).toBe('located');
    const far = withState(state, {
      items: [{ ...itemAt(state, 60, 0, 'known'), detected: true }, itemAt(state, 0, 70, 'other')],
    });
    const [farPulse] = eventsOfType(stepOnce(far, PRESS_Q).events, 'RadarPulse');
    expect(farPulse?.signal?.reading).toBe('strong');
  });

  it('calls a far item located when it is the only one left and already known', () => {
    const state = parked();
    const start = withState(state, { items: [{ ...itemAt(state, 80), detected: true }] });
    const [pulse] = eventsOfType(stepOnce(start, PRESS_Q).events, 'RadarPulse');
    expect(pulse?.signal?.reading).toBe('located');
  });

  it('keeps the result of the minerals as it was', () => {
    const state = parked();
    const start = withState(withMinerals(state, [mineralAt(state, 'buried', 92, 0)]), {
      items: [itemAt(state, 30)],
    });
    const [pulse] = eventsOfType(stepOnce(start, PRESS_Q).events, 'RadarPulse');
    expect(pulse).toMatchObject({ result: 'distance', distance: 90 });
    expect(pulse?.signal?.reading).toBe('located');
  });
});

describe('T-TOOL: itemSignal', () => {
  it('says none when the level never had items', () => {
    expect(itemSignal(parked())).toEqual({ kind: 'none' });
  });

  it('says recovered when storage already holds all of them', () => {
    const items = [{ id: 'a', moduleId: 'gyro', type: 'surface', requires: [], x: 9, z: 0 }];
    const state = parked({ level: { wind: 0, items }, collectedItems: ['a'] });
    expect(itemSignal(state)).toEqual({ kind: 'recovered' });
  });

  it('says clear when all that remained is in cargo', () => {
    const state = parked();
    const items = [{ ...itemAt(state, 40), collected: true }];
    expect(itemSignal(withState(state, { items }))).toEqual({ kind: 'clear' });
  });

  it('keeps the last reading until the next pulse', () => {
    const state = parked();
    const start = withState(state, { items: [itemAt(state, 150)] });
    expect(itemSignal(start)).toEqual({ kind: 'unknown', reading: null, direction: null });
    const { state: after } = run(stepOnce(start, PRESS_Q).state, NO_INPUT, 5);
    expect(itemSignal(after)).toEqual({ kind: 'unknown', reading: 'weak', direction: null });
  });

  it('follows the lander once located', () => {
    const state = parked();
    const start = withState(state, { items: [{ ...itemAt(state, 30), detected: true }] });
    expect(itemSignal(start)).toMatchObject({ kind: 'located', dx: 30, dz: 0, distance: 30 });
    const moved = withState(start, { lander: { x: 10 } });
    expect(itemSignal(moved)).toMatchObject({ kind: 'located', dx: 20, distance: 20 });
  });

  it('shows the nearest located item', () => {
    const state = parked();
    const items = [
      { ...itemAt(state, 60, 0, 'far'), detected: true },
      { ...itemAt(state, 0, 20, 'near'), detected: true },
    ];
    expect(itemSignal(withState(state, { items }))).toMatchObject({ id: 'near', distance: 20 });
  });

  it('counts a buried item uncovered by digging as located', () => {
    const state = parked();
    const items = [{ ...itemAt(state, 5), type: 'buried' as const, exposed: true }];
    expect(itemSignal(withState(state, { items })).kind).toBe('located');
  });

  it('says whether the mission has the tools the item needs', () => {
    const state = parked({ level: { wind: 0, tools: [], battery: 0, laser: 0 } });
    const items = [{ ...itemAt(state, 5), requires: ['laser' as const], detected: true }];
    expect(itemSignal(withState(state, { items }))).toMatchObject({ reachable: false });
    const free = [{ ...itemAt(state, 5), detected: true }];
    expect(itemSignal(withState(state, { items: free }))).toMatchObject({ reachable: true });
  });
});

describe('T-TOOL: module left behind', () => {
  const withLastMineral = (items: (state: MissionState) => ItemState[]) => {
    const state = parked();
    return withState(withMinerals(state, [mineralAt(state, 'surface', 2, 0)]), {
      items: items(state),
    });
  };

  it('tells when the last mineral leaves an item on the planet', () => {
    const { events } = stepOnce(withLastMineral((state) => [itemAt(state, 150)]));
    expect(eventsOfType(events, 'SignalLeftBehind')).toHaveLength(1);
  });

  it('says nothing with no item left', () => {
    const { events } = stepOnce(
      withLastMineral((state) => [{ ...itemAt(state, 150), collected: true }]),
    );
    expect(eventsOfType(events, 'SignalLeftBehind')).toEqual([]);
  });
});

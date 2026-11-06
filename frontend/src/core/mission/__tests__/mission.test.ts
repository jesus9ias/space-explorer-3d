// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  inAir,
  inOrbit,
  input,
  newMission,
  NO_INPUT,
  parkedAt,
  run,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import type { MissionState } from '../types';

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

describe('T-MIS: createMission', () => {
  it('starts in DEPARTURE with the effective values', () => {
    const state = newMission({ params: { fuel: 42, battery: 11, laser: 3, hp: 4 } });
    expect(state).toMatchObject({
      phase: 'DEPARTURE',
      fuel: 42,
      battery: 11,
      laser: 3,
      hp: 4,
      time: 0,
      craters: [],
      escapeArmed: false,
      failure: null,
    });
  });

  it('places minerals on the terrain', () => {
    const state = newMission();
    expect(state.minerals.map((mineral) => mineral.id)).toEqual([
      'surface-1',
      'surface-2',
      'underwater-1',
      'buried-1',
    ]);
    const buried = state.minerals.find((mineral) => mineral.type === 'buried')!;
    expect(buried.exposed).toBe(false);
    expect(state.minerals.find((mineral) => mineral.type === 'surface')!.exposed).toBe(true);
  });

  it('leaves out items already collected', () => {
    const items = [
      {
        id: 'a',
        moduleId: 'gyro' as const,
        type: 'surface' as const,
        x: 40,
        z: 0,
        requires: [],
      },
      {
        id: 'b',
        moduleId: 'shocks' as const,
        type: 'surface' as const,
        x: 0,
        z: 40,
        requires: [],
      },
    ];
    const state = newMission({ level: { items }, collectedItems: ['a'] });
    expect(state.items.map((item) => item.id)).toEqual(['b']);
  });

  it('holds only plain data', () => {
    const state = newMission();
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('T-MIS: step is pure', () => {
  it.each<[string, MissionState]>([
    ['departure', newMission()],
    ['orbit', inOrbit(newMission())],
    ['descent', inAir(newMission())],
    ['parked', parkedAt(newMission())],
  ])('does not change its input in %s', (_name, state) => {
    const frozen = deepFreeze(state);
    expect(() =>
      stepOnce(frozen, input({ moveX: 1, thrust: true, thrustPressed: true, laser: true })),
    ).not.toThrow();
  });

  it('gives the same result for the same input', () => {
    const state = newMission();
    expect(stepOnce(state).state).toEqual(stepOnce(state).state);
  });

  it('does nothing in a terminal state', () => {
    for (const phase of ['COMPLETE', 'FAILED', 'ABORTED'] as const) {
      const state = withState(newMission(), { phase });
      const result = stepOnce(state, input({ moveX: 1 }));
      expect(result.state).toEqual(state);
      expect(result.events).toEqual([]);
    }
  });
});

describe('T-MIS: phase transitions', () => {
  it('DEPARTURE ignores input and burns nothing', () => {
    const { state } = run(newMission(), input({ moveX: 1, thrust: true }), 1);
    expect(state.phase).toBe('DEPARTURE');
    expect(state.lander.x).toBe(0);
    expect(state.fuel).toBe(100);
  });

  it('moves DEPARTURE to ORBIT at the departure time, not before', () => {
    expect(run(newMission(), NO_INPUT, C.DEPARTURE_TIME - 1 / 60).state.phase).toBe('DEPARTURE');
    expect(run(newMission(), NO_INPUT, C.DEPARTURE_TIME).state.phase).toBe('ORBIT');
  });

  it('emits a PhaseChanged event', () => {
    const { events } = run(newMission(), NO_INPUT, C.DEPARTURE_TIME);
    expect(events).toContainEqual({ type: 'PhaseChanged', from: 'DEPARTURE', to: 'ORBIT' });
  });

  it('does not run the mission clock during DEPARTURE', () => {
    expect(run(newMission(), NO_INPUT, 2).state.time).toBe(0);
  });

  it('starts the mission clock with ORBIT', () => {
    expect(run(newMission(), NO_INPUT, C.DEPARTURE_TIME + 1).state.time).toBeCloseTo(1, 6);
  });
});

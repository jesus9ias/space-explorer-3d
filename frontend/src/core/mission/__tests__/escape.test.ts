// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  eventsOfType,
  inAir,
  input,
  mineralAt,
  newMission,
  parkedAt,
  run,
  stepOnce,
  withMinerals,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { missionResult } from '../escape';
import type { MissionState } from '../types';

const THRUST = input({ thrust: true });
const calm = () => newMission({ level: { wind: 0 } });
const collectAll = (state: MissionState) =>
  withState(state, {
    minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
  });

function nearEscape(state: MissionState, armed: boolean, below = 1): MissionState {
  return withState(state, {
    escapeArmed: armed,
    lander: { x: 0, y: C.START_ALTITUDE - below, z: 0, vx: 0, vy: 30, vz: 0, parked: false },
  });
}

describe('T-MIS: escape arming', () => {
  it('arms only once below the margin', () => {
    const at = (below: number) =>
      stepOnce(withState(inAir(calm()), { lander: { y: C.START_ALTITUDE - below, vy: 0 } })).state
        .escapeArmed;
    expect(at(C.ESCAPE_ARM_MARGIN - 1)).toBe(false);
    expect(at(C.ESCAPE_ARM_MARGIN + 1)).toBe(true);
  });

  it('stays armed after climbing back', () => {
    const start = withState(inAir(calm()), {
      escapeArmed: true,
      lander: { y: C.START_ALTITUDE - 50, vy: 0 },
    });
    expect(stepOnce(start).state.escapeArmed).toBe(true);
  });

  it('does nothing above the altitude while not armed', () => {
    const start = withState(nearEscape(inAir(calm()), false), {
      lander: { y: C.START_ALTITUDE + 50 },
    });
    expect(stepOnce(start, THRUST).state.phase).toBe('DESCENT');
  });
});

describe('T-MIS: ending at the escape altitude', () => {
  it('completes in ESCAPE', () => {
    const start = nearEscape(collectAll(inAir(calm(), 10, 'ESCAPE')), true, 0.1);
    const { state, events } = stepOnce(start, THRUST);
    expect(state.phase).toBe('COMPLETE');
    expect(eventsOfType(events, 'MissionCompleted')).toHaveLength(1);
  });

  it('aborts with minerals missing, and reports the counts', () => {
    const start = nearEscape(inAir(calm(), 10, 'SURFACE'), true, 0.1);
    const { state, events } = stepOnce(start, THRUST);
    expect(state.phase).toBe('ABORTED');
    expect(eventsOfType(events, 'MissionAborted')).toEqual([
      { type: 'MissionAborted', collected: 0, required: 4 },
    ]);
    expect(missionResult(state)).toEqual({ collected: 0, required: 4 });
  });

  it('ignores optional items for completion', () => {
    const start = nearEscape(collectAll(inAir(calm(), 10, 'ESCAPE')), true, 0.1);
    const item = {
      id: 'i',
      moduleId: 'gyro' as const,
      type: 'surface' as const,
      requires: [],
      x: 500,
      y: 0,
      z: 500,
      exposed: true,
      collected: false,
      beaconTime: 0,
    };
    expect(stepOnce(withState(start, { items: [item] }), THRUST).state.phase).toBe('COMPLETE');
  });

  it('stops counting the mission clock at the end', () => {
    const start = nearEscape(collectAll(inAir(calm(), 10, 'ESCAPE')), true, 0.1);
    const ended = stepOnce(start, THRUST).state;
    expect(run(ended, THRUST, 2).state.time).toBe(ended.time);
  });
});

describe('T-MIS: the last mineral', () => {
  const lastMineral = (phase: MissionState['phase']) => {
    const state = parkedAt(calm());
    return withState(withMinerals(state, [mineralAt(state, 'surface', 2, 0)]), {
      phase,
      lander: { parked: false },
    });
  };

  it('moves SURFACE to ESCAPE', () => {
    expect(stepOnce(lastMineral('SURFACE')).state.phase).toBe('ESCAPE');
  });

  it('moves DESCENT to ESCAPE', () => {
    expect(stepOnce(lastMineral('DESCENT')).state.phase).toBe('ESCAPE');
  });

  it('lets the lander keep landing and hopping in ESCAPE', () => {
    const parked = withState(parkedAt(collectAll(calm())), { phase: 'ESCAPE' });
    const hop = stepOnce(parked, input({ thrust: true, thrustPressed: true }));
    expect(hop.state.lander.parked).toBe(false);
    expect(hop.state.phase).toBe('ESCAPE');
  });
});

describe('T-MIS: early-escape warning', () => {
  const climbing = (below: number, vy = 30, armed = true) =>
    withState(nearEscape(inAir(calm(), 10, 'SURFACE'), armed, below), { lander: { vy } });

  it('reports the metres left', () => {
    const [warning] = eventsOfType(stepOnce(climbing(150)).events, 'EscapeWarning');
    expect(warning?.metresLeft).toBeGreaterThan(149);
    expect(warning?.metresLeft).toBeLessThanOrEqual(150);
  });

  it('needs the lander inside the margin', () => {
    expect(eventsOfType(stepOnce(climbing(250)).events, 'EscapeWarning')).toEqual([]);
  });

  it('needs the lander climbing', () => {
    expect(eventsOfType(stepOnce(climbing(150, -5)).events, 'EscapeWarning')).toEqual([]);
  });

  it('needs the check armed', () => {
    expect(eventsOfType(stepOnce(climbing(50, 30, false)).events, 'EscapeWarning')).toEqual([]);
  });

  it('repeats at most every interval', () => {
    const { events } = run(climbing(190, 2), THRUST, 1);
    expect(eventsOfType(events, 'EscapeWarning')).toHaveLength(2);
  });
});

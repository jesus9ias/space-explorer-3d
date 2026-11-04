// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  eventsOfType,
  inLake,
  input,
  newMission,
  NO_INPUT,
  run,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';

const SPACE = input({ thrust: true });

describe('T-FLT: lava', () => {
  const lava = () => newMission({ level: { wind: 0, liquid: 'lava' } });

  it('destroys the lander on contact, whatever its HP', () => {
    const { state, events } = stepOnce(inLake(lava()));
    expect(state.phase).toBe('EXPLODING');
    expect(state.failure).toBe('lava');
    expect(eventsOfType(events, 'Exploded')).toEqual([{ type: 'Exploded', cause: 'lava' }]);
    expect(state.hp).toBe(3);
  });

  it('does nothing to a lander above it', () => {
    const state = lava();
    const above = withState(inLake(state), { lander: { y: 5 } });
    expect(stepOnce(above).state.phase).toBe('SURFACE');
  });

  it('counts as contact when a crater floor drops below it', () => {
    const start = withState(inLake(lava()), { lander: { y: -C.WATER_LINE_OFFSET + 0.01 } });
    const falling = withState(start, { lander: { vy: -3 } });
    expect(stepOnce(falling).state.phase).toBe('EXPLODING');
  });
});

describe('T-FLT: acid', () => {
  const acid = () => inLake(newMission({ level: { wind: 0, liquid: 'acid' } }));

  it('doubles the turbine burn', () => {
    const start = acid();
    expect(start.battery - run(start, SPACE, 1).state.battery).toBeCloseTo(C.TURBINE_BURN * 2, 6);
  });

  it('also doubles it when moving sideways', () => {
    const start = acid();
    const { state } = run(start, input({ moveX: 1 }), 1);
    expect(start.battery - state.battery).toBeCloseTo(C.TURBINE_BURN * 2, 6);
  });

  it('burns nothing with no input', () => {
    const start = acid();
    expect(run(start, NO_INPUT, 1).state.battery).toBe(start.battery);
  });

  it('otherwise behaves like water', () => {
    expect(stepOnce(acid()).state.phase).toBe('SURFACE');
  });
});

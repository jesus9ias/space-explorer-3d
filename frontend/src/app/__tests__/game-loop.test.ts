import { describe, expect, it, vi } from 'vitest';
import { createFixedStepLoop } from '../game-loop';

const STEP = 1 / 60;

function setup() {
  const step = vi.fn();
  const draw = vi.fn();
  return { step, draw, loop: createFixedStepLoop({ stepSeconds: STEP, maxSteps: 5, step, draw }) };
}

describe('createFixedStepLoop', () => {
  it('runs one step for one step of time', () => {
    const { loop, step } = setup();
    loop.advance(STEP);
    expect(step).toHaveBeenCalledOnce();
    expect(step).toHaveBeenCalledWith(STEP);
  });

  it('runs no step for less time, and keeps the remainder', () => {
    const { loop, step } = setup();
    loop.advance(STEP / 2);
    expect(step).not.toHaveBeenCalled();
    loop.advance(STEP / 2);
    expect(step).toHaveBeenCalledOnce();
  });

  it('runs several steps for a long frame', () => {
    const { loop, step } = setup();
    loop.advance(STEP * 3);
    expect(step).toHaveBeenCalledTimes(3);
  });

  it('caps the steps per frame and drops the rest of the time', () => {
    const { loop, step } = setup();
    loop.advance(10);
    expect(step).toHaveBeenCalledTimes(5);
    step.mockClear();
    loop.advance(0);
    expect(step).not.toHaveBeenCalled();
  });

  it('draws once per frame, with how far it is into the next step', () => {
    const { loop, draw } = setup();
    loop.advance(STEP * 1.25);
    expect(draw).toHaveBeenCalledOnce();
    expect(draw.mock.calls[0]![0]).toBeCloseTo(0.25, 6);
  });

  it('draws with alpha between 0 and 1 even after a capped frame', () => {
    const { loop, draw } = setup();
    loop.advance(10);
    expect(draw.mock.calls[0]![0]).toBeGreaterThanOrEqual(0);
    expect(draw.mock.calls[0]![0]).toBeLessThan(1);
  });

  it('can run without steps, for a paused mission', () => {
    const { loop, step, draw } = setup();
    loop.advance(STEP * 3, false);
    expect(step).not.toHaveBeenCalled();
    expect(draw).toHaveBeenCalledOnce();
    loop.advance(STEP / 2);
    expect(step).not.toHaveBeenCalled();
  });
});

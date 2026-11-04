import { describe, expect, it, vi } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { input, NO_INPUT, parkedAt, withState } from '../../../features/support/mission-builder';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { applyLoadout } from '../../meta/loadout';
import { createMissionController } from '../mission-controller';

const DT = 1 / 60;

function setup(seeds = [1, 2, 3]) {
  const level = createFixtureLevel({ wind: 0 });
  const nextSeed = vi.fn(() => seeds.shift() ?? 0);
  const controller = createMissionController({
    params: applyLoadout(level, [], [], TEST_CONSTANTS),
    constants: TEST_CONSTANTS,
    nextSeed,
  });
  return { controller, nextSeed };
}

describe('mission controller', () => {
  it('starts a mission with a random seed', () => {
    const { controller, nextSeed } = setup([42]);
    expect(nextSeed).toHaveBeenCalledOnce();
    expect(controller.state.phase).toBe('DEPARTURE');
    expect(controller.state.rng.state).not.toBe(0);
  });

  it('steps the mission and keeps the previous state for interpolation', () => {
    const { controller } = setup();
    const first = controller.state;
    controller.step(NO_INPUT, DT);
    expect(controller.previous).toBe(first);
    expect(controller.state.time).toBeCloseTo(DT, 10);
  });

  it('hands events to its listener', () => {
    const { controller } = setup();
    const listener = vi.fn();
    controller.onEvents(listener);
    controller.setStateForDebug(parkedAt(controller.state));
    controller.step(input({ thrust: true, thrustPressed: true }), DT);
    expect(listener.mock.calls[0]![0]).toContainEqual({ type: 'LiftedOff' });
  });

  describe('pause', () => {
    it('does not advance while paused', () => {
      const { controller } = setup();
      controller.pause();
      const before = controller.state;
      controller.step(NO_INPUT, DT);
      expect(controller.state).toBe(before);
      expect(controller.paused).toBe(true);
    });

    it('continues after resume', () => {
      const { controller } = setup();
      controller.pause();
      controller.resume();
      controller.step(NO_INPUT, DT);
      expect(controller.state.time).toBeCloseTo(DT, 10);
    });

    it('toggles with the pause action', () => {
      const { controller } = setup();
      controller.action('pause');
      expect(controller.paused).toBe(true);
      controller.action('pause');
      expect(controller.paused).toBe(false);
    });

    it('notifies subscribers', () => {
      const { controller } = setup();
      const listener = vi.fn();
      controller.subscribe(listener);
      controller.pause();
      expect(listener).toHaveBeenCalled();
    });

    it('cannot pause a finished mission', () => {
      const { controller } = setup();
      controller.setStateForDebug(withState(controller.state, { phase: 'FAILED' }));
      controller.action('pause');
      expect(controller.paused).toBe(false);
    });

    it('pauses when the window loses focus', () => {
      const { controller } = setup();
      controller.focusLost();
      expect(controller.paused).toBe(true);
    });
  });

  describe('controls help', () => {
    it('opens over a paused mission', () => {
      const { controller } = setup();
      controller.action('help');
      expect(controller.helpOpen).toBe(true);
      expect(controller.paused).toBe(true);
    });

    it('closes with the pause key, leaving the mission paused', () => {
      const { controller } = setup();
      controller.action('help');
      controller.action('pause');
      expect(controller.helpOpen).toBe(false);
      expect(controller.paused).toBe(true);
    });

    it('does not open on a finished mission', () => {
      const { controller } = setup();
      controller.setStateForDebug(withState(controller.state, { phase: 'COMPLETE' }));
      controller.action('help');
      expect(controller.helpOpen).toBe(false);
    });
  });

  describe('restart', () => {
    it('the key is ignored in a live mission', () => {
      const { controller } = setup();
      controller.step(NO_INPUT, DT);
      const before = controller.state;
      controller.action('restart');
      expect(controller.state).toBe(before);
    });

    it('the key is ignored while paused', () => {
      const { controller } = setup();
      controller.pause();
      const before = controller.state;
      controller.action('restart');
      expect(controller.state).toBe(before);
    });

    it.each(['FAILED', 'ABORTED', 'COMPLETE'] as const)('the key works on %s', (phase) => {
      const { controller } = setup();
      controller.setStateForDebug(withState(controller.state, { phase }));
      controller.action('restart');
      expect(controller.state.phase).toBe('DEPARTURE');
    });

    it('starts over with empty cargo, no craters and a new seed', () => {
      const { controller, nextSeed } = setup();
      const mined = controller.state.minerals.map((mineral) => ({ ...mineral, collected: true }));
      controller.setStateForDebug(
        withState(controller.state, {
          minerals: mined,
          craters: [{ x: 0, z: 0, r: 6, depth: 2 }],
        }),
      );
      controller.pause();
      controller.restart();
      expect(controller.paused).toBe(false);
      expect(controller.state.craters).toEqual([]);
      expect(controller.state.minerals.some((mineral) => mineral.collected)).toBe(false);
      expect(controller.state.time).toBe(0);
      expect(nextSeed).toHaveBeenCalledTimes(2);
    });

    it('notifies subscribers and resets the previous state', () => {
      const { controller } = setup();
      const listener = vi.fn();
      controller.subscribe(listener);
      controller.restart();
      expect(listener).toHaveBeenCalled();
      expect(controller.previous).toBe(controller.state);
    });
  });

  describe('messages', () => {
    const parked = (controller: ReturnType<typeof setup>['controller']) =>
      controller.setStateForDebug(parkedAt(controller.state));

    it('shows an event as a timed message, measured on the mission clock', () => {
      const { controller } = setup();
      parked(controller);
      controller.step(input({ moveX: 1 }), DT);
      expect(controller.message?.key).toBe('cannotDrive');
      for (let i = 0; i < 180; i++) controller.step(NO_INPUT, DT);
      expect(controller.message).toBe(null);
    });

    it('clears on restart', () => {
      const { controller } = setup();
      parked(controller);
      controller.step(input({ moveX: 1 }), DT);
      controller.restart();
      expect(controller.message).toBe(null);
    });
  });

  it('counts damage for the screen flash', () => {
    const { controller } = setup();
    const state = withState(parkedAt(controller.state), {
      phase: 'DESCENT',
      lander: { y: 100, vy: -18, parked: false },
    });
    const y = state.lander.y;
    expect(y).toBe(100);
    expect(controller.damageCount).toBe(0);
    const start = controller.state;
    controller.setStateForDebug(
      withState(start, {
        phase: 'ORBIT',
        orbit: {
          ...start.orbit,
          asteroids: [{ ...start.orbit.asteroids[0]!, x: -0.5, y: 0.9, z: 0 }],
        },
      }),
    );
    controller.step(NO_INPUT, DT);
    expect(controller.damageCount).toBe(1);
  });

  it('remembers the laser key, for the land first prompt', () => {
    const { controller } = setup();
    controller.step(input({ laser: true }), DT);
    expect(controller.laserHeld).toBe(true);
    controller.step(NO_INPUT, DT);
    expect(controller.laserHeld).toBe(false);
  });
});

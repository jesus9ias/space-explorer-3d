import { describe, expect, it, vi } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { input, NO_INPUT, parkedAt, withState } from '../../../features/support/mission-builder';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { applyLoadout } from '../../meta/loadout';
import { createMissionController, type MissionController } from '../mission-controller';

const DT = 1 / 60;

function setup() {
  return createMissionController({
    params: applyLoadout(createFixtureLevel({ wind: 0 }), [], [], TEST_CONSTANTS),
    constants: TEST_CONSTANTS,
    nextSeed: vi.fn(() => 1),
  });
}

/** One step of orbit that reaches its goal, as play does (spec 5.8). */
function enterAtmosphere(controller: MissionController, hp = 2, time = 30): void {
  const { orbit } = controller.state;
  controller.setStateForDebug(
    withState(controller.state, {
      phase: 'ORBIT',
      phaseTime: 0,
      hp,
      time,
      orbit: {
        ...orbit,
        distance: orbit.goal,
        asteroids: [],
        pirates: [],
        fighters: [],
        bolts: [],
      },
    }),
  );
  controller.step(NO_INPUT, DT);
}

function destroy(controller: MissionController): void {
  controller.setStateForDebug(
    withState(controller.state, {
      phase: 'EXPLODING',
      phaseTime: TEST_CONSTANTS.EXPLOSION_TIME,
      failure: 'crash',
    }),
  );
  controller.step(NO_INPUT, DT);
}

describe('T-CHK: the checkpoint after the orbit', () => {
  it('a new mission has none', () => {
    const controller = setup();
    destroy(controller);
    expect(controller.state.phase).toBe('FAILED');
    expect(controller.canRetry).toBe(false);
  });

  it('is set by the step that reaches ENTRY from ORBIT', () => {
    const controller = setup();
    enterAtmosphere(controller);
    expect(controller.state.phase).toBe('ENTRY');
    destroy(controller);
    expect(controller.state.phase).toBe('FAILED');
    expect(controller.canRetry).toBe(true);
  });

  it('is not set by a debug jump past the orbit', () => {
    const controller = setup();
    controller.setStateForDebug(parkedAt(controller.state));
    destroy(controller);
    expect(controller.canRetry).toBe(false);
  });

  it('is not offered while the mission is live', () => {
    const controller = setup();
    enterAtmosphere(controller);
    expect(controller.canRetry).toBe(false);
  });

  it('a retry goes back to the state that reached ENTRY', () => {
    const controller = setup();
    enterAtmosphere(controller, 2, 30);
    const checkpoint = controller.state;
    controller.setStateForDebug(
      withState(controller.state, {
        minerals: controller.state.minerals.map((mineral, i) => ({
          ...mineral,
          collected: i === 0,
        })),
        craters: [{ x: 0, z: 0, r: 6, depth: 2 }],
        hp: 1,
      }),
    );
    destroy(controller);
    controller.retry();
    expect(controller.state).toBe(checkpoint);
    expect(controller.previous).toBe(checkpoint);
    expect(controller.state.phase).toBe('ENTRY');
    expect(controller.state.hp).toBe(2);
    expect(controller.state.time).toBeCloseTo(30 + DT, 10);
    expect(controller.state.craters).toEqual([]);
    expect(controller.state.minerals.some((mineral) => mineral.collected)).toBe(false);
  });

  it("a retry restores the run's record at the checkpoint", () => {
    const controller = setup();
    enterAtmosphere(controller);
    const record = controller.runStats;
    controller.setStateForDebug(parkedAt(controller.state));
    controller.step(input({ thrust: true, thrustPressed: true }), DT);
    expect(controller.runStats.hops).toBe(1);
    destroy(controller);
    controller.retry();
    expect(controller.runStats).toBe(record);
  });

  it('a retry clears the pause and the message, and notifies', () => {
    const controller = setup();
    enterAtmosphere(controller);
    controller.setStateForDebug(parkedAt(controller.state));
    controller.step(input({ moveX: 1 }), DT);
    expect(controller.message).not.toBe(null);
    destroy(controller);
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.retry();
    expect(listener).toHaveBeenCalled();
    expect(controller.paused).toBe(false);
    expect(controller.message).toBe(null);
  });

  it('stays through retries', () => {
    const controller = setup();
    enterAtmosphere(controller);
    destroy(controller);
    controller.retry();
    destroy(controller);
    expect(controller.canRetry).toBe(true);
    controller.retry();
    expect(controller.state.phase).toBe('ENTRY');
  });

  it('does nothing without a checkpoint', () => {
    const controller = setup();
    destroy(controller);
    const failed = controller.state;
    controller.retry();
    expect(controller.state).toBe(failed);
  });

  it('is cleared by a restart', () => {
    const controller = setup();
    enterAtmosphere(controller);
    destroy(controller);
    controller.restart();
    expect(controller.state.phase).toBe('DEPARTURE');
    destroy(controller);
    expect(controller.canRetry).toBe(false);
  });

  it.each(['ABORTED', 'COMPLETE'] as const)('is not offered on %s', (phase) => {
    const controller = setup();
    enterAtmosphere(controller);
    controller.setStateForDebug(withState(controller.state, { phase }));
    expect(controller.canRetry).toBe(false);
  });

  it('R retries when it can, and restarts otherwise', () => {
    const controller = setup();
    enterAtmosphere(controller);
    destroy(controller);
    controller.action('restart');
    expect(controller.state.phase).toBe('ENTRY');

    const other = setup();
    destroy(other);
    other.action('restart');
    expect(other.state.phase).toBe('DEPARTURE');
  });
});

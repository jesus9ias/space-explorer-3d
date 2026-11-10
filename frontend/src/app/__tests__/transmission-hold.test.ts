import { describe, expect, it, vi } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { NO_INPUT } from '../../../features/support/mission-builder';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { applyLoadout } from '../../meta/loadout';
import { createMissionController } from '../mission-controller';

const DT = 1 / 60;

function setup(transmission?: { skippable: boolean }) {
  const level = createFixtureLevel({ region: 2, wind: 0 });
  return createMissionController({
    params: applyLoadout(level, [], [], TEST_CONSTANTS),
    constants: TEST_CONSTANTS,
    restartDepartureTime: 1,
    ...(transmission && { transmission }),
    nextSeed: () => 1,
  });
}

function throughLaunch(controller: ReturnType<typeof setup>): void {
  const steps = Math.round(TEST_CONSTANTS.DEPARTURE_TIME / DT) + 2;
  for (let i = 0; i < steps; i++) controller.step(NO_INPUT, DT);
}

describe('the transmission holds the mission (spec 18.5)', () => {
  it('shows nothing on a mission without one', () => {
    const controller = setup();
    throughLaunch(controller);
    expect(controller.transmission).toBeNull();
    expect(controller.state.time).toBeGreaterThan(0);
  });

  it('starts when the launch ends, and holds orbit with the clock at 0', () => {
    const controller = setup({ skippable: false });
    expect(controller.transmission).toBeNull();
    throughLaunch(controller);
    expect(controller.transmission).toEqual({ skippable: false });
    expect(controller.state.phase).toBe('ORBIT');
    const held = controller.state;
    for (let i = 0; i < 60; i++) controller.step(NO_INPUT, DT);
    expect(controller.state).toBe(held);
    expect(controller.state.time).toBe(0);
  });

  it('lets orbit start when it ends, and tells its listener once', () => {
    const controller = setup({ skippable: false });
    const ended = vi.fn();
    controller.onTransmissionEnded(ended);
    throughLaunch(controller);
    controller.endTransmission();
    controller.endTransmission();
    expect(ended).toHaveBeenCalledOnce();
    expect(controller.transmission).toBeNull();
    controller.step(NO_INPUT, DT);
    expect(controller.state.time).toBeCloseTo(DT, 10);
  });

  it('notifies subscribers when it starts and ends', () => {
    const controller = setup({ skippable: true });
    const listener = vi.fn();
    controller.subscribe(listener);
    throughLaunch(controller);
    const calls = listener.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    controller.endTransmission();
    expect(listener.mock.calls.length).toBeGreaterThan(calls);
  });

  it('ignores the pause key the first time, and skips with it once seen', () => {
    const first = setup({ skippable: false });
    throughLaunch(first);
    first.action('pause');
    expect(first.paused).toBe(false);
    expect(first.transmission).not.toBeNull();

    const seen = setup({ skippable: true });
    throughLaunch(seen);
    seen.action('pause');
    expect(seen.paused).toBe(false);
    expect(seen.transmission).toBeNull();
  });

  it('does not pause or open help over it', () => {
    const controller = setup({ skippable: false });
    throughLaunch(controller);
    controller.focusLost();
    controller.action('help');
    expect(controller.paused).toBe(false);
    expect(controller.helpOpen).toBe(false);
  });

  it('is not shown again after a restart', () => {
    const controller = setup({ skippable: false });
    throughLaunch(controller);
    controller.endTransmission();
    controller.restart();
    throughLaunch(controller);
    expect(controller.transmission).toBeNull();
    expect(controller.state.time).toBeGreaterThan(0);
  });

  it('is not shown after a restart during the launch either', () => {
    const controller = setup({ skippable: false });
    controller.step(NO_INPUT, DT);
    controller.restart();
    throughLaunch(controller);
    expect(controller.transmission).toBeNull();
  });
});

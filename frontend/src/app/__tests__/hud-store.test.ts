import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { NO_INPUT, withState } from '../../../features/support/mission-builder';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { applyLoadout } from '../../meta/loadout';
import { createHudStore } from '../hud-store';
import { createMissionController } from '../mission-controller';

function setup() {
  const controller = createMissionController({
    params: applyLoadout(createFixtureLevel(), [], [], TEST_CONSTANTS),
    constants: TEST_CONSTANTS,
    nextSeed: () => 1,
  });
  return { controller, store: createHudStore(controller) };
}

describe('hud store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the same snapshot between refreshes, so React does not re-render', () => {
    const { controller, store } = setup();
    const unsubscribe = store.subscribe(() => undefined);
    const first = store.getSnapshot();
    controller.step(NO_INPUT, 1 / 60);
    expect(store.getSnapshot()).toBe(first);
    unsubscribe();
  });

  it('refreshes about 10 times per second', () => {
    const { store } = setup();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    vi.advanceTimersByTime(1000);
    expect(listener).toHaveBeenCalledTimes(10);
    unsubscribe();
  });

  it('refreshes at once when the controller changes', () => {
    const { controller, store } = setup();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    controller.pause();
    expect(listener).toHaveBeenCalledOnce();
    expect(store.getSnapshot().paused).toBe(true);
    unsubscribe();
  });

  it('has a result only when the mission is over', () => {
    const { controller, store } = setup();
    const unsubscribe = store.subscribe(() => undefined);
    expect(store.getSnapshot().result).toBe(null);
    controller.setStateForDebug(
      withState(controller.state, { phase: 'FAILED', failure: 'stranded' }),
    );
    expect(store.getSnapshot().result?.kind).toBe('failed');
    unsubscribe();
  });

  it('stops its timer when nobody listens', () => {
    const { store } = setup();
    const listener = vi.fn();
    store.subscribe(listener)();
    vi.advanceTimersByTime(1000);
    expect(listener).not.toHaveBeenCalled();
  });
});

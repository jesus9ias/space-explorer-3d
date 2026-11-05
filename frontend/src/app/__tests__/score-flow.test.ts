// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { input, parkedAt } from '../../../features/support/mission-builder';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { EMPTY_RUN_STATS } from '../../meta/achievements';
import { applyLoadout } from '../../meta/loadout';
import { createNewSave } from '../../meta/save';
import { createMissionController } from '../mission-controller';
import { parseSave } from '../persistence/save-io';
import { INITIAL_ROUTE, route } from '../router';

const DT = 1 / 60;

function newController() {
  return createMissionController({
    params: applyLoadout(createFixtureLevel({ wind: 0 }), [], [], TEST_CONSTANTS),
    constants: TEST_CONSTANTS,
    nextSeed: vi.fn(() => 1),
  });
}

describe('mission controller: run stats', () => {
  it('starts empty', () => {
    expect(newController().runStats).toEqual(EMPTY_RUN_STATS);
  });

  it('tracks what happens in each step', () => {
    const controller = newController();
    controller.setStateForDebug(parkedAt(controller.state));
    controller.step(input({ thrust: true, thrustPressed: true }), DT);
    expect(controller.runStats.hops).toBe(1);
  });

  it('starts over on a restart', () => {
    const controller = newController();
    controller.setStateForDebug(parkedAt(controller.state));
    controller.step(input({ thrust: true, thrustPressed: true }), DT);
    controller.restart();
    expect(controller.runStats).toEqual(EMPTY_RUN_STATS);
  });
});

describe('router: leaderboard and achievements', () => {
  it('opens each one, and goes back to the selector', () => {
    const leaderboard = route(INITIAL_ROUTE, { type: 'openLeaderboard' });
    expect(leaderboard).toEqual({ screen: 'leaderboard' });
    expect(route(leaderboard, { type: 'back' })).toEqual(INITIAL_ROUTE);
    const achievements = route(INITIAL_ROUTE, { type: 'openAchievements' });
    expect(achievements).toEqual({ screen: 'achievements' });
    expect(route(achievements, { type: 'back' })).toEqual(INITIAL_ROUTE);
  });
});

describe('T-SAVE: top runs', () => {
  const defaults = () => createNewSave({ language: 'en', theme: 'dark' });
  const run = { score: 2450, levelId: 1, time: 150, date: '2026-11-04', player: 'Ana' };

  it('keeps a run on a level that exists', () => {
    const text = JSON.stringify({ ...defaults(), topRuns: [run] });
    expect(parseSave(text, defaults()).save.topRuns).toEqual([run]);
  });

  it('rejects a run on a level that does not exist', () => {
    const text = JSON.stringify({ ...defaults(), topRuns: [{ ...run, levelId: 99 }] });
    const { save, warnings } = parseSave(text, defaults());
    expect(save.topRuns).toEqual([]);
    expect(warnings).toEqual(['topRuns']);
  });
});

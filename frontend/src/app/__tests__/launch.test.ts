import { describe, expect, it, vi } from 'vitest';
import { createFixtureLevel } from '../../../features/support/fixture-level';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { newMission, withState } from '../../../features/support/mission-builder';
import { LAUNCH, LAUNCH_SECONDS } from '../../content/launch';
import { CONSTANTS } from '../../core/constants';
import { applyLoadout } from '../../meta/loadout';
import { createMissionController } from '../mission-controller';
import { hudView, type HudExtras } from '../viewmodels/hud';

const extras: HudExtras = { message: null, damageCount: 0, laserHeld: false };

describe('T-LAUNCH: the timeline and the mission', () => {
  it('lasts as long as the real departure', () => {
    expect(CONSTANTS.DEPARTURE_TIME).toBeCloseTo(LAUNCH_SECONDS, 10);
  });
});

describe('T-LAUNCH: a restart', () => {
  const setup = () =>
    createMissionController({
      params: applyLoadout(createFixtureLevel({ wind: 0 }), [], [], TEST_CONSTANTS),
      constants: { ...TEST_CONSTANTS, DEPARTURE_TIME: LAUNCH_SECONDS },
      restartDepartureTime: LAUNCH.exitSeconds,
      nextSeed: vi.fn(() => 1),
    });

  it('plays the whole launch the first time', () => {
    expect(setup().state.constants.DEPARTURE_TIME).toBe(LAUNCH_SECONDS);
  });

  it('plays only the exit after a restart', () => {
    const controller = setup();
    controller.restart();
    expect(controller.state.phase).toBe('DEPARTURE');
    expect(controller.state.constants.DEPARTURE_TIME).toBe(LAUNCH.exitSeconds);
  });

  it('changes nothing else in the constants', () => {
    const controller = setup();
    controller.restart();
    expect({ ...controller.state.constants, DEPARTURE_TIME: 0 }).toEqual({
      ...TEST_CONSTANTS,
      DEPARTURE_TIME: 0,
    });
  });

  it('keeps the departure time when no restart time is given', () => {
    const controller = createMissionController({
      params: applyLoadout(createFixtureLevel({ wind: 0 }), [], [], TEST_CONSTANTS),
      constants: TEST_CONSTANTS,
      nextSeed: vi.fn(() => 1),
    });
    controller.restart();
    expect(controller.state.constants.DEPARTURE_TIME).toBe(TEST_CONSTANTS.DEPARTURE_TIME);
  });
});

describe('T-LAUNCH: prompts', () => {
  const at = (phaseTime: number) =>
    hudView(
      withState(newMission(), {
        phaseTime,
        constants: { ...TEST_CONSTANTS, DEPARTURE_TIME: LAUNCH_SECONDS },
      }),
      extras,
    ).prompt;

  it('says the door is opening', () => {
    expect(at(0)).toMatchObject({ key: 'launchDoor' });
  });

  it('counts the green lights in words', () => {
    const lights = (count: number) => LAUNCH.doorSeconds + LAUNCH.lightSeconds * count;
    expect(at(lights(0))).toEqual({ key: 'launchLights', params: { lights: 0 } });
    expect(at(lights(2))).toEqual({ key: 'launchLights', params: { lights: 2 } });
    expect(at(lights(3))).toEqual({ key: 'launchLights', params: { lights: 3 } });
  });

  it('says the lander is leaving during the exit', () => {
    expect(at(LAUNCH_SECONDS - 1)).toMatchObject({ key: 'leaving' });
  });
});

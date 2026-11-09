import type { LevelConfig } from '../../src/content/types';
import { createMission } from '../../src/core/mission/mission';
import type { MissionState, WeatherState } from '../../src/core/mission/types';
import { applyLoadout } from '../../src/meta/loadout';
import { createFixtureLevel } from './fixture-level';
import { TEST_COMBAT } from './combat-builder';
import { withState } from './mission-builder';
import { TEST_CONSTANTS } from './test-constants';

/** A mission on the fixture level with the given weather and the frozen values (D-56). */
export function newWeatherMission(
  weather: LevelConfig['weather'],
  level: Partial<LevelConfig> = {},
): MissionState {
  const fixture = createFixtureLevel({ region: 2, weather, ...level });
  return createMission(applyLoadout(fixture, [], [], TEST_CONSTANTS), {
    orbitSeed: 1,
    collectedItems: [],
    constants: TEST_CONSTANTS,
    combat: TEST_COMBAT,
  });
}

export function withWeather(state: MissionState, patch: Partial<WeatherState>): MissionState {
  return withState(state, { weather: { ...state.weather, ...patch } });
}

/** A strike warning about to run out, as the simulation would hold it. */
export function warningAt(x: number, z: number, timeLeft: number) {
  return { x, z, timeLeft };
}

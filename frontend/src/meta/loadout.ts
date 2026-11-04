import type { LevelConfig, ModuleId, ToolId } from '../content/types';
import type { GameConstants } from '../core/constants';
import type { MissionParams } from '../core/mission/params';

/** Stage 1 resolves tools and base values. Module effects arrive in Stage 4 (spec 14). */
export function applyLoadout(
  level: LevelConfig,
  _modules: readonly ModuleId[],
  unlockedTools: readonly ToolId[],
  constants: GameConstants,
): MissionParams {
  const tools = [...new Set([...level.tools, ...unlockedTools])];
  const toolCharge = (tool: ToolId, levelValue: number, unlockedValue: number) =>
    !level.tools.includes(tool) && tools.includes(tool) ? unlockedValue : levelValue;

  return {
    level,
    tools,
    fuel: level.fuel,
    battery: toolCharge('turbines', level.battery, constants.UNLOCKED_BATTERY),
    laser: toolCharge('laser', level.laser, constants.UNLOCKED_LASER),
    hp: constants.START_HP,
    shieldCharges: 0,
    windFactor: 1,
    safeImpact: constants.SAFE_IMPACT,
    crashImpact: constants.CRASH_IMPACT,
    radarRadius: constants.RADAR_RADIUS,
    radarShowsDirection: false,
    allMineralsDetected: false,
  };
}

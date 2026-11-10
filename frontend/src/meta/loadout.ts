import { regionOf } from '../content/levels';
import { LOADOUT_SLOTS, LOADOUT_SLOTS_BY_REGION, moduleById } from '../content/modules';
import type { LevelConfig, ModuleId, RelicId, ToolId } from '../content/types';
import type { GameConstants } from '../core/constants';
import type { MissionParams } from '../core/mission/params';

/** The effective values of one mission: the level, its tools and the loadout (spec 7.6). */
export function applyLoadout(
  level: LevelConfig,
  modules: readonly ModuleId[],
  unlockedTools: readonly ToolId[],
  constants: GameConstants,
  ownedRelics: readonly string[] = [],
): MissionParams {
  const tools = [...new Set([...level.tools, ...unlockedTools])];
  const toolCharge = (tool: ToolId, levelValue: number, unlockedValue: number) =>
    !level.tools.includes(tool) && tools.includes(tool) ? unlockedValue : levelValue;

  const params: MissionParams = {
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

  for (const id of modules.slice(0, slotsFor(level))) {
    const { effect, needsTool } = moduleById(id);
    if (needsTool && !tools.includes(needsTool)) continue;
    // Amounts add up, so that modules of a family stack (D-03).
    params.fuel += effect.fuel ?? 0;
    params.battery += effect.battery ?? 0;
    params.laser += effect.laser ?? 0;
    params.hp += effect.hp ?? 0;
    params.shieldCharges += effect.shieldCharges ?? 0;
    // These replace the base value.
    params.windFactor = effect.windFactor ?? params.windFactor;
    params.safeImpact = effect.safeImpact ?? params.safeImpact;
    params.crashImpact = effect.crashImpact ?? params.crashImpact;
    params.radarRadius = effect.radarRadius ?? params.radarRadius;
    params.radarShowsDirection = effect.radarShowsDirection ?? params.radarShowsDirection;
    params.allMineralsDetected = effect.allMineralsDetected ?? params.allMineralsDetected;
    // Region II's values are set only by a module that changes them (spec 18.12).
    if (effect.deflectorCharges) {
      params.deflectorCharges = (params.deflectorCharges ?? 0) + effect.deflectorCharges;
    }
    if (effect.laserRange !== undefined) params.laserRange = effect.laserRange;
    if (effect.laserDpsFactor !== undefined) params.laserDpsFactor = effect.laserDpsFactor;
    if (effect.faultFactor !== undefined) params.faultFactor = effect.faultFactor;
    if (effect.warningFactor !== undefined) params.warningFactor = effect.warningFactor;
  }
  // Relics take no slot, and apply by themselves on the boss's level (spec 18.8, D-57).
  if (level.boss) {
    params.shards = countRelic(ownedRelics, 'disruptor_shard');
    params.hasLens = countRelic(ownedRelics, 'prism_lens') > 0;
    params.powerCells = countRelic(ownedRelics, 'power_cell');
  }
  return params;
}

/** A relic drop's id ends with its relic, such as umbra.power_cell (spec 18.12). */
const countRelic = (drops: readonly string[], relic: RelicId) =>
  new Set(drops.filter((drop) => drop.endsWith(`.${relic}`))).size;

/** 3 slots in Region I and 5 in Region II (spec 18.1). */
export function slotsFor(level: LevelConfig): number {
  return LOADOUT_SLOTS_BY_REGION[regionOf(level)];
}

/** Equips or takes off a module. A full loadout adds nothing. */
export function toggleLoadout(
  loadout: readonly ModuleId[],
  id: ModuleId,
  slots: number = LOADOUT_SLOTS,
): ModuleId[] {
  if (loadout.includes(id)) return loadout.filter((module) => module !== id);
  if (loadout.length >= slots) return [...loadout];
  return [...loadout, id];
}

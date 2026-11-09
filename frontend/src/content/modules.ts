import { LEVELS } from './levels';
import type { LevelConfig, ModuleId, ToolId } from './types';

/** Slots per region (spec 18.1, D-54). */
export const LOADOUT_SLOTS_BY_REGION = { 1: 3, 2: 5 } as const;

/** The slots of Region I, the only ones before Region II. */
export const LOADOUT_SLOTS = LOADOUT_SLOTS_BY_REGION[1];

export type ModuleFamily = 'fuel' | 'battery' | 'laser' | 'radar' | 'hull' | 'shield' | 'flight';

export interface ModuleEffect {
  fuel?: number;
  battery?: number;
  laser?: number;
  radarRadius?: number;
  radarShowsDirection?: boolean;
  allMineralsDetected?: boolean;
  hp?: number;
  shieldCharges?: number;
  windFactor?: number;
  safeImpact?: number;
  crashImpact?: number;
}

export interface ModuleDefinition {
  id: ModuleId;
  family: ModuleFamily;
  effect: ModuleEffect;
  /** A module of this tool has no effect in a mission without it (spec 7.3). */
  needsTool?: ToolId;
}

/** Spec 7.3. Names and effects in words come from i18n: module.<id>.name and .effect */
export const MODULES: ModuleDefinition[] = [
  { id: 'fuel_tank_1', family: 'fuel', effect: { fuel: 15 } },
  { id: 'fuel_tank_2', family: 'fuel', effect: { fuel: 25 } },
  { id: 'battery_1', family: 'battery', effect: { battery: 40 }, needsTool: 'turbines' },
  { id: 'battery_2', family: 'battery', effect: { battery: 60 }, needsTool: 'turbines' },
  { id: 'laser_cap', family: 'laser', effect: { laser: 3 }, needsTool: 'laser' },
  {
    id: 'radar_array',
    family: 'radar',
    effect: { radarRadius: 90, radarShowsDirection: true },
  },
  { id: 'prospector', family: 'radar', effect: { allMineralsDetected: true } },
  { id: 'hull_plating', family: 'hull', effect: { hp: 1 } },
  { id: 'shield_1', family: 'shield', effect: { shieldCharges: 1 } },
  { id: 'shield_2', family: 'shield', effect: { shieldCharges: 2 } },
  { id: 'gyro', family: 'flight', effect: { windFactor: 0.5 } },
  { id: 'shocks', family: 'flight', effect: { safeImpact: 14, crashImpact: 36 } },
];

export function moduleById(id: ModuleId): ModuleDefinition {
  const module = MODULES.find((candidate) => candidate.id === id);
  if (!module) throw new Error(`Unknown module ${id}`);
  return module;
}

/** The planet where a module is found. */
export function originOfModule(id: ModuleId): LevelConfig | null {
  return LEVELS.find((level) => level.items.some((item) => item.moduleId === id)) ?? null;
}

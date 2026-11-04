import type { LevelConfig, ToolId } from '../../content/types';
import type { GameConstants } from '../constants';

/** Effective values for one mission. meta/loadout computes them (spec 3.4). */
export interface MissionParams {
  level: LevelConfig;
  tools: ToolId[];
  fuel: number;
  battery: number;
  laser: number;
  hp: number;
  shieldCharges: number;
  windFactor: number;
  safeImpact: number;
  crashImpact: number;
  radarRadius: number;
  radarShowsDirection: boolean;
  allMineralsDetected: boolean;
}

export interface MissionOptions {
  orbitSeed: number;
  collectedItems: string[];
  /** No orbit collisions. Only for the reference pilot and development builds. */
  orbitGod?: boolean;
  constants?: GameConstants;
}

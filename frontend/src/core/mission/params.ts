import type { LevelConfig, ToolId } from '../../content/types';
import type { BossConstants, CombatConstants, GameConstants, VarietyConstants } from '../constants';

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
  /** Region II modules (spec 18.7, 18.12). Left out, they take Region I's defaults. */
  deflectorCharges?: number;
  /** Metres, replacing LASER_RANGE. */
  laserRange?: number;
  /** Multiplies LASER_DPS. */
  laserDpsFactor?: number;
  /** Multiplies ENGINE_FAULT_TIME. */
  faultFactor?: number;
  /** Multiplies the warning of every strike. */
  warningFactor?: number;
  /** Relics in storage, set on the boss's level only (spec 18.8, D-57). */
  powerCells?: number;
  /** Disruptor shards in storage. The disruptor works with all three. */
  shards?: number;
  hasLens?: boolean;
}

export interface MissionOptions {
  orbitSeed: number;
  collectedItems: string[];
  /** No orbit collisions. Only for the reference pilot and development builds. */
  orbitGod?: boolean;
  constants?: GameConstants;
  /** Region II values. Tests pass frozen ones (D-56). */
  combat?: CombatConstants;
  /** The Warlord's values. Tests pass frozen ones (D-56). */
  boss?: BossConstants;
  /** Asteroid kinds and hunters. Tests pass frozen ones (D-70). */
  variety?: VarietyConstants;
  /** Ids of relic drops already in storage: their aliens drop nothing (spec 18.6). */
  ownedRelics?: string[];
}

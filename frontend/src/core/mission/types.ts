import type { MineralKind, ModuleId, SiteType, ToolId } from '../../content/types';
import type { GameConstants } from '../constants';
import type { RandomState } from '../random';
import type { Crater } from '../terrain/terrain';
import type { RadarReading } from './events';
import type { MissionParams } from './params';

export interface InputFrame {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
  thrust: boolean;
  thrustPressed: boolean;
  boost: boolean;
  laser: boolean;
  radarPressed: boolean;
}

export type MissionPhase =
  | 'DEPARTURE'
  | 'ORBIT'
  | 'ENTRY'
  | 'DESCENT'
  | 'SURFACE'
  | 'ESCAPE'
  | 'EXPLODING'
  | 'COMPLETE'
  | 'FAILED'
  | 'ABORTED';

export type FailureCause =
  'collision' | 'crash' | 'hard-landing' | 'lake-bed' | 'lava' | 'stranded' | 'battery';

export type DamageSource = 'asteroid' | 'pirate' | 'landing' | 'lake-bed';

export type Propulsion = 'thrusters' | 'turbines';

export interface LanderState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  parked: boolean;
}

export interface AsteroidState {
  x: number;
  y: number;
  z: number;
  scale: number;
  radius: number;
  driftX: number;
  driftY: number;
  driftZ: number;
}

export interface PirateState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  curve: number;
  life: number;
  timer: number;
}

export interface OrbitState {
  distance: number;
  goal: number;
  asteroids: AsteroidState[];
  pirates: PirateState[];
}

interface SiteState {
  id: string;
  type: SiteType;
  x: number;
  y: number;
  z: number;
  exposed: boolean;
  collected: boolean;
  beaconTime: number;
}

export interface MineralState extends SiteState {
  mineralKind: MineralKind;
  detected: boolean;
}

export interface ItemState extends SiteState {
  moduleId: ModuleId;
  requires: ToolId[];
  /** Located by the radar. Lasts for the whole mission (spec 7.3). */
  detected?: boolean;
}

/** Plain data only, so that a mission can be compared and copied. */
export interface MissionState {
  phase: MissionPhase;
  params: MissionParams;
  constants: GameConstants;
  orbitGod: boolean;
  rng: RandomState;
  /** Mission clock: from the start of ORBIT to the end, without pauses. */
  time: number;
  phaseTime: number;
  lander: LanderState;
  hp: number;
  shieldCharges: number;
  invulnerable: number;
  fuel: number;
  battery: number;
  laser: number;
  orbit: OrbitState;
  minerals: MineralState[];
  items: ItemState[];
  craters: Crater[];
  wind: { x: number; z: number };
  propulsion: Propulsion | null;
  lasing: boolean;
  boosting: boolean;
  moveHeld: boolean;
  radarCooldown: number;
  /** What the last pulse read. The HUD keeps it until the next one. */
  lastPulse: RadarReading | null;
  strandedTime: number;
  escapeArmed: boolean;
  escapeWarnCooldown: number;
  failure: FailureCause | null;
}

import type {
  AlienKind,
  AsteroidKind,
  MineralKind,
  ModuleId,
  RelicId,
  SiteType,
  ToolId,
} from '../../content/types';
import type { BossConstants, CombatConstants, GameConstants, VarietyConstants } from '../constants';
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
  /** F held: the lander fires at the locked alien (spec 18.5). */
  fire?: boolean;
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
  | 'collision'
  | 'crash'
  | 'hard-landing'
  | 'lake-bed'
  | 'lava'
  | 'stranded'
  | 'battery'
  | 'shot'
  | 'lightning'
  | 'meteor';

export type DamageSource =
  'asteroid' | 'pirate' | 'bolt' | 'landing' | 'lake-bed' | 'alien' | 'lightning' | 'meteor';

/** What an alien leaves when destroyed: the id of a mineral, or of a relic drop. */
export type AlienDrop = { kind: 'mineral'; id: string } | { kind: 'relic'; id: string };

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** An alien of the Xaugork on the planet (spec 18.5). Its position is its center. */
export interface AlienState {
  id: string;
  kind: AlienKind;
  x: number;
  y: number;
  z: number;
  /** A drone circles this point. */
  homeX: number;
  homeZ: number;
  angle: number;
  hp: number;
  alive: boolean;
  cooldown: number;
  /** Seconds of charge left. 0 when not charging. */
  charge: number;
  /** Where the charge aims: the lander's center when it began. */
  lock: Point | null;
  drop: AlienDrop | null;
}

/** A relic, hidden until its alien falls (spec 18.6). */
export interface RelicState {
  /** The drop id, such as umbra.power_cell. */
  id: string;
  relicId: RelicId;
  x: number;
  y: number;
  z: number;
  dropped: boolean;
  collected: boolean;
}

/** The Warlord of level 24, from its arrival on (spec 18.8). Its position is its center. */
export interface WarlordState {
  x: number;
  y: number;
  z: number;
  hp: number;
  alive: boolean;
  /** Seconds of its descent left. 0 once it hovers. */
  arriving: number;
  /** Seconds the shield stays down. 0 while it is up. */
  shieldDown: number;
  /** Seconds until the disruptor works again. */
  disruptorCooldown: number;
  cooldown: number;
  /** Seconds of a volley's charge left. 0 when not charging. */
  charge: number;
  /** The volley's points, locked when the charge began. */
  locks: Point[] | null;
  /** Below half its HP: the shorter cooldown, after its second drones. */
  enraged: boolean;
  /** The lander's fire met its armor without the lens in this step. */
  scattering: boolean;
}

/** The wormhole key, from the Warlord's fall on (spec 18.8). */
export interface KeyState {
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

/** One hazard that warns and then strikes a point (spec 18.4). */
export interface StrikeTimer {
  /** Seconds until the next strike point is chosen. */
  nextIn: number;
  /** The chosen point, from the warning to the bolt. */
  warning: { x: number; z: number; timeLeft: number } | null;
}

/** The deterministic weather of a mission, drawn from its own generator (spec 18.4). */
export interface WeatherState {
  rng: RandomState;
  lightning: StrikeTimer | null;
  meteors: StrikeTimer | null;
  gust: { nextIn: number; elapsed: number; active: boolean } | null;
  /** Engine fault seconds left. 0 when the engines are sound. */
  faultTime: number;
}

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
  /** Missing on the rocks of a level with no mix (spec 19.1). */
  kind?: AsteroidKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  radius: number;
  driftX: number;
  driftY: number;
  driftZ: number;
  /** A shard's length over its width, along its fixed unit axis. */
  stretch?: number;
  axisX?: number;
  axisY?: number;
  axisZ?: number;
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
  /** The side a pair's second pirate enters from, -1 or 1 (spec 19.2). */
  pairSide?: number;
}

/** A Xaugork fighter in orbit (spec 18.5). Positions are relative to the lander's Z. */
export interface FighterState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  /** Its offset from the lander on X and Y, where it holds. */
  postX: number;
  postY: number;
  /** Seconds since it entered. */
  life: number;
  /** Seconds until it enters, while waiting in the pool. */
  timer: number;
  cooldown: number;
  /** Seconds of charge left. 0 when not charging. */
  charge: number;
  /** The lander's center when the charge began. */
  lock: Point | null;
  /** Its velocity on a dive at the end of its life (spec 19.2). */
  dive?: { vx: number; vy: number; vz: number };
}

/** A fighter's bolt, flying straight. */
export interface BoltState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface OrbitState {
  distance: number;
  goal: number;
  asteroids: AsteroidState[];
  pirates: PirateState[];
  fighters: FighterState[];
  bolts: BoltState[];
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
  combat: CombatConstants;
  bossConstants: BossConstants;
  variety: VarietyConstants;
  orbitGod: boolean;
  rng: RandomState;
  /** Mission clock: from the start of ORBIT to the end, without pauses. */
  time: number;
  phaseTime: number;
  lander: LanderState;
  hp: number;
  shieldCharges: number;
  /** Alien shots the deflector can still absorb (spec 18.7). */
  deflectorCharges: number;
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
  weather: WeatherState;
  aliens: AlienState[];
  relics: RelicState[];
  /** The alien the lander's fire is locked on. */
  target: string | null;
  firing: boolean;
  /** Fire is held with no alien to lock on. */
  noTarget: boolean;
  /** Level 24 only, from the Warlord's arrival. */
  warlord: WarlordState | null;
  /** From the Warlord's fall. */
  wormholeKey: KeyState | null;
}

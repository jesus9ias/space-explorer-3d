import type { AlienKind, ModuleId, RelicId, SiteType } from '../../content/types';
import type { AlienDrop, DamageSource, FailureCause, MissionPhase, Point } from './types';

export type RadarResult =
  | { result: 'found'; count: number }
  | { result: 'distance'; distance: number; direction?: { x: number; z: number } }
  | { result: 'no-signal' };

/** What a pulse says about the modules on the planet (spec 7.3). */
export interface ModuleSignal {
  reading: 'weak' | 'strong' | 'located';
  direction?: { x: number; z: number };
}

export type RadarReading = RadarResult & { signal?: ModuleSignal };

/** What happened in a step. Audio, HUD and achievements read these (spec 3.4). */
export type GameEvent =
  | { type: 'PhaseChanged'; from: MissionPhase; to: MissionPhase }
  | { type: 'Damaged'; source: DamageSource; hp: number }
  | { type: 'ShieldAbsorbed'; source: DamageSource; charges: number }
  | { type: 'DeflectorAbsorbed'; charges: number }
  | { type: 'Landed'; impact: number; hard: boolean }
  | { type: 'LiftedOff' }
  | { type: 'Submerged' }
  | { type: 'Surfaced' }
  | { type: 'CannotDrive' }
  | { type: 'MineralCollected'; id: string; siteType: SiteType }
  | { type: 'ItemCollected'; id: string; moduleId: ModuleId }
  | { type: 'MineralExposed'; id: string }
  | { type: 'ItemExposed'; id: string }
  | ({ type: 'RadarPulse' } & RadarReading)
  | { type: 'SignalLeftBehind' }
  | { type: 'EscapeWarning'; metresLeft: number }
  | { type: 'Exploded'; cause: FailureCause }
  /** index: the fighter's place in the pool (spec 18.5). */
  | { type: 'FighterCharging'; index: number }
  | { type: 'FighterFired'; index: number }
  /** A fighter at the end of its life dives at the lander (spec 19.2). */
  | { type: 'FighterDiving'; index: number }
  | { type: 'AlienCharging'; id: string }
  /** at: where the shot went, for the drawing. */
  | { type: 'AlienFired'; id: string; hit: boolean; at?: Point }
  | { type: 'AlienDestroyed'; id: string; kind: AlienKind; drop: AlienDrop | null }
  | { type: 'RelicCollected'; id: string; relicId: RelicId }
  /** The Warlord of level 24 (spec 18.8). */
  | { type: 'BossArrived' }
  | { type: 'BossCharging' }
  /** at: the volley's points, for the drawing. */
  | { type: 'BossFired'; hit: boolean; at: Point[] }
  | { type: 'ShieldDown' }
  | { type: 'ShieldUp' }
  /** Q near the Warlord without the three shards. */
  | { type: 'DisruptorIncomplete'; shards: number }
  | { type: 'BossDefeated' }
  | { type: 'KeyCollected' }
  /** A strike point was chosen: marker, flash and sound (spec 18.4). */
  | { type: 'StrikeWarning'; kind: 'lightning' | 'meteor'; x: number; z: number }
  | { type: 'LightningStrike'; x: number; z: number; hit: boolean }
  | { type: 'MeteorImpact'; x: number; z: number; hit: boolean }
  /** An engine fault started or restarted. */
  | { type: 'EngineFault' }
  | { type: 'MissionCompleted' }
  | { type: 'MissionFailed'; cause: FailureCause }
  | { type: 'MissionAborted'; collected: number; required: number };

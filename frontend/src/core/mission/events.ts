import type { ModuleId, SiteType } from '../../content/types';
import type { DamageSource, FailureCause, MissionPhase } from './types';

export type RadarResult =
  | { result: 'found'; count: number }
  | { result: 'distance'; distance: number; direction?: { x: number; z: number } }
  | { result: 'no-signal' };

/** What happened in a step. Audio, HUD and achievements read these (spec 3.4). */
export type GameEvent =
  | { type: 'PhaseChanged'; from: MissionPhase; to: MissionPhase }
  | { type: 'Damaged'; source: DamageSource; hp: number }
  | { type: 'ShieldAbsorbed'; source: DamageSource; charges: number }
  | { type: 'Landed'; impact: number; hard: boolean }
  | { type: 'LiftedOff' }
  | { type: 'Submerged' }
  | { type: 'Surfaced' }
  | { type: 'CannotDrive' }
  | { type: 'MineralCollected'; id: string; siteType: SiteType }
  | { type: 'ItemCollected'; id: string; moduleId: ModuleId }
  | { type: 'MineralExposed'; id: string }
  | { type: 'ItemExposed'; id: string }
  | ({ type: 'RadarPulse' } & RadarResult)
  | { type: 'EscapeWarning'; metresLeft: number }
  | { type: 'Exploded'; cause: FailureCause }
  | { type: 'MissionCompleted' }
  | { type: 'MissionFailed'; cause: FailureCause }
  | { type: 'MissionAborted'; collected: number; required: number };

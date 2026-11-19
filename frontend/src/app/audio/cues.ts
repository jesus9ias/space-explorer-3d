import {
  CRASH_RATE,
  LOW_RESOURCE_FRACTION,
  RADAR_RATE,
  WARNING_INTERVAL_SECONDS,
  WIND_FULL_STRENGTH,
  WIND_MIN_GAIN,
  type CueId,
  type LoopId,
  type StingId,
} from '../../content/audio';
import { isInWater } from '../../core/flight/flight';
import type { GameEvent } from '../../core/mission/events';
import type { MissionState } from '../../core/mission/types';
import { isOnPlanet, isTinted } from '../viewmodels/hud';

export interface Cue {
  id: CueId;
  /** Playback speed, which also changes the pitch. */
  rate: number;
}

export type LoopLevels = Partial<Record<LoopId, number>>;

/** What the rate limit of the warnings needs to remember between steps. */
export interface CueMemory {
  lastWarningAt: number;
}

export const NEW_CUE_MEMORY: CueMemory = { lastWarningAt: -Infinity };

export interface AudioFrame {
  cues: Cue[];
  loops: LoopLevels;
  underwater: boolean;
  sting: StingId | null;
  memory: CueMemory;
}

const WARNING = 'warning';

function cueForEvent(event: GameEvent): Cue | null {
  const plain = (id: CueId): Cue => ({ id, rate: 1 });
  switch (event.type) {
    case 'Damaged':
      if (event.source === 'lake-bed') return plain('lake_bed');
      // A hard landing has its own sound, from the Landed event of the same step,
      // and so do a strike during a fault and a meteor hit (spec 18.11).
      if (event.source === 'landing' || event.source === 'lightning' || event.source === 'meteor') {
        return null;
      }
      return { id: 'crash', rate: CRASH_RATE[event.source] };
    case 'ShieldAbsorbed':
    case 'DeflectorAbsorbed':
      return plain('deflect');
    case 'Exploded':
      return plain('explosion');
    case 'Landed':
      return plain(event.hard ? 'land_hard' : 'land_soft');
    case 'LiftedOff':
      return plain('ignition');
    case 'Submerged':
      return plain('splash');
    case 'Surfaced':
      return plain('surface');
    case 'MineralCollected':
      return plain('collect');
    case 'ItemCollected':
      return plain('item');
    case 'MineralExposed':
    case 'ItemExposed':
      return plain('expose');
    case 'RadarPulse':
      if (event.result === 'found' || event.signal?.reading === 'located') {
        return { id: 'radar', rate: RADAR_RATE.inRange };
      }
      return {
        id: 'radar',
        rate: event.signal?.reading === 'strong' ? RADAR_RATE.strongSignal : RADAR_RATE.nothing,
      };
    case 'EscapeWarning':
    case 'CannotDrive':
      return plain(WARNING);
    case 'PhaseChanged':
      return event.from === 'DEPARTURE' ? plain('airlock') : null;
    case 'AlienCharging':
    case 'FighterCharging':
    case 'FighterDiving':
    case 'BossCharging':
      return plain('alien_charge');
    case 'AlienFired':
    case 'FighterFired':
    case 'BossFired':
      return plain('alien_shot');
    case 'BossArrived':
      return plain('warlord_arrival');
    case 'ShieldDown':
      return plain('shield_down');
    case 'BossDefeated':
      return plain('warlord_destroyed');
    case 'KeyCollected':
      return plain('relic');
    case 'AlienDestroyed':
      return plain('alien_destroyed');
    case 'RelicCollected':
      return plain('relic');
    case 'StrikeWarning':
      return plain('lightning_warning');
    case 'LightningStrike':
      return plain('thunder');
    case 'EngineFault':
      return plain('engine_fault');
    case 'MeteorImpact':
      return plain('meteor_impact');
    default:
      return null;
  }
}

function loopsFor(state: MissionState, underwater: boolean): LoopLevels {
  if (state.phase === 'ORBIT') {
    return state.boosting ? { boost: 1 } : {};
  }
  if (!isOnPlanet(state)) return {};

  const loops: LoopLevels = {};
  if (state.propulsion === 'thrusters') loops.thrusters = 1;
  if (state.propulsion === 'turbines') loops.turbines = 1;
  if (state.lasing || state.firing) loops.laser = 1;
  if (underwater) {
    loops.underwater = 1;
    return loops;
  }
  const strength = Math.hypot(state.wind.x, state.wind.z);
  if (strength > 0) {
    loops.wind = Math.min(1, WIND_MIN_GAIN + (1 - WIND_MIN_GAIN) * (strength / WIND_FULL_STRENGTH));
  }
  return loops;
}

function resourceIsLow(state: MissionState): boolean {
  if (!isOnPlanet(state) || state.lander.parked) return false;
  const { params, constants, lander } = state;
  if (isInWater(params.level, lander.y, constants)) {
    return (
      params.tools.includes('turbines') && state.battery < params.battery * LOW_RESOURCE_FRACTION
    );
  }
  return state.fuel < params.fuel * LOW_RESOURCE_FRACTION;
}

/** Turns what happened in a step into sound. Pure, so that it is tested with no browser. */
export function cuesFor(
  events: readonly GameEvent[],
  state: MissionState,
  memory: CueMemory = NEW_CUE_MEMORY,
): AudioFrame {
  const cues: Cue[] = [];
  let sting: StingId | null = null;
  let warningWanted = resourceIsLow(state);

  for (const event of events) {
    if (event.type === 'MissionCompleted') sting = 'complete';
    if (event.type === 'MissionFailed') sting = 'failure';
    const cue = cueForEvent(event);
    if (cue?.id === WARNING) warningWanted = true;
    else if (cue) cues.push(cue);
  }

  let { lastWarningAt } = memory;
  if (warningWanted && state.time - lastWarningAt >= WARNING_INTERVAL_SECONDS) {
    cues.push({ id: WARNING, rate: 1 });
    lastWarningAt = state.time;
  }

  const underwater = isTinted(state);
  return {
    cues,
    loops: loopsFor(state, underwater),
    underwater,
    sting,
    memory: { lastWarningAt },
  };
}

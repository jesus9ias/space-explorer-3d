import type { LevelConfig, ToolId } from '../src/content/types';
import { CONSTANTS, type GameConstants } from '../src/core/constants';
import { isInWater } from '../src/core/flight/flight';
import { createMission, step } from '../src/core/mission/mission';
import type { InputFrame, ItemState, MineralState, MissionState } from '../src/core/mission/types';
import { groundY } from '../src/core/terrain/terrain';
import { applyLoadout } from '../src/meta/loadout';

const DT = 1 / 60;
const MAX_STEPS = 60 * 60 * 20;
const STEER_DEADBAND = 1;
const FINE_STEER_DISTANCE = 5;
const FINE_STEER_DEADBAND = 0.25;
/** Seconds of an alien's charge left when a parked pilot hops out of its aim. */
const HOP_BEFORE_SHOT = 0.6;

const IDLE: InputFrame = {
  moveX: 0,
  moveY: 0,
  thrust: false,
  thrustPressed: false,
  boost: false,
  laser: false,
  radarPressed: false,
};

export interface PilotOptions {
  orbitSeed: number;
  constants?: GameConstants;
  /** Which optional items to go for. By default, none. */
  items?: 'none' | 'free' | 'all';
  unlockedTools?: ToolId[];
}

export interface PilotResult {
  state: MissionState;
  log: string[];
  seconds: number;
  fuelLeftPercent: number;
  lowestBatteryPercent: number;
}

function altitude(state: MissionState): number {
  const { x, y, z } = state.lander;
  return y - groundY(state.params.level, state.craters, x, z);
}

function brake(state: MissionState): InputFrame {
  return { ...IDLE, thrust: state.lander.vy < -Math.max(5, altitude(state) * 0.25), fire: true };
}

/** An alien about to fire at where the lander is now. */
function aboutToBeHit(state: MissionState): boolean {
  const { lander } = state;
  const centerY = lander.y + state.constants.LANDER_CENTER_HEIGHT;
  return state.aliens.some(
    (alien) =>
      alien.alive &&
      alien.charge > 0 &&
      alien.charge < HOP_BEFORE_SHOT &&
      alien.lock !== null &&
      Math.hypot(alien.lock.x - lander.x, alien.lock.y - centerY, alien.lock.z - lander.z) <
        state.combat.ALIEN_SHOT_RADIUS,
  );
}

function steer(state: MissionState, dx: number, dz: number): Pick<InputFrame, 'moveX' | 'moveY'> {
  const { vx, vz } = state.lander;
  const distance = Math.hypot(dx, dz) || 1;
  const speed = Math.min(distance * 0.8, 12);
  const errorX = (dx / distance) * speed - vx;
  const errorZ = (dz / distance) * speed - vz;
  // Finer close to the site: with no wind to help, it would never settle on the last metre.
  const deadband = distance < FINE_STEER_DISTANCE ? FINE_STEER_DEADBAND : STEER_DEADBAND;
  return {
    moveX: errorX > deadband ? 1 : errorX < -deadband ? -1 : 0,
    moveY: errorZ > deadband ? -1 : errorZ < -deadband ? 1 : 0,
  };
}

function fly(state: MissionState, target: MineralState | ItemState): InputFrame {
  const c = state.constants;
  const { lander } = state;
  const dx = target.x - lander.x;
  const dz = target.z - lander.z;
  const distance = Math.hypot(dx, dz);
  const radarPressed =
    'detected' in target && target.type === 'buried' && !target.detected && distance < 45;

  if (lander.parked) {
    // Fight first: a hop dodges a shot, and a target in sight is fired at before digging.
    if (aboutToBeHit(state)) return { ...IDLE, thrust: true, thrustPressed: true };
    if (state.target !== null) return { ...IDLE, fire: true };
    const onSite = target.type === 'buried' && distance < 1.5 && !target.exposed;
    if (onSite) return { ...IDLE, laser: true };
    return { ...IDLE, thrust: true, thrustPressed: true, radarPressed };
  }

  const height = altitude(state);
  let thrust: boolean;
  if (isInWater(state.params.level, lander.y, c)) thrust = false;
  else if (distance > 5) thrust = lander.vy < (12 - height) * 0.5;
  else thrust = lander.vy < -Math.max(4, height * 0.4);

  return { ...IDLE, ...steer(state, dx, dz), thrust, radarPressed, fire: true };
}

/** Nearest to the landing point first, as a fixed route. */
function nextTarget(
  state: MissionState,
  wantsItem: (item: ItemState) => boolean,
): MineralState | ItemState | undefined {
  return [...state.minerals, ...state.items.filter(wantsItem)]
    .filter((site) => !site.collected)
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
}

function decide(state: MissionState, wantsItem: (item: ItemState) => boolean): InputFrame {
  switch (state.phase) {
    case 'DESCENT':
      return brake(state);
    case 'SURFACE':
    case 'ESCAPE': {
      const target = nextTarget(state, wantsItem);
      if (target) return fly(state, target);
      // Full thrust all the way, deliberately not optimal (spec 6.4).
      return { ...IDLE, thrust: true, thrustPressed: state.lander.parked, fire: true };
    }
    default:
      return IDLE;
  }
}

/** Plays a whole mission with no modules, through step() alone, with god mode in orbit. */
export function playMission(level: LevelConfig, options: PilotOptions): PilotResult {
  const constants = options.constants ?? CONSTANTS;
  const wanted = options.items ?? 'none';
  const wantsItem = (item: ItemState) =>
    wanted === 'all' || (wanted === 'free' && item.requires.length === 0);
  let state = createMission(applyLoadout(level, [], options.unlockedTools ?? [], constants), {
    orbitSeed: options.orbitSeed,
    collectedItems: [],
    orbitGod: true,
    constants,
  });
  const log: string[] = [];
  let lowestBattery = state.battery;

  for (let i = 0; i < MAX_STEPS; i++) {
    const result = step(state, decide(state, wantsItem), DT);
    state = result.state;
    lowestBattery = Math.min(lowestBattery, state.battery);
    for (const event of result.events) {
      if (event.type === 'PhaseChanged' || event.type === 'MineralCollected') {
        const label = event.type === 'PhaseChanged' ? event.to : `${event.siteType} mineral`;
        log.push(`${label} t=${state.time.toFixed(0)} fuel=${state.fuel.toFixed(0)}`);
      }
    }
    if (state.phase === 'COMPLETE' || state.phase === 'FAILED' || state.phase === 'ABORTED') break;
  }

  return {
    state,
    log,
    seconds: state.time,
    fuelLeftPercent: (state.fuel / state.params.fuel) * 100,
    lowestBatteryPercent:
      state.params.battery > 0 ? (lowestBattery / state.params.battery) * 100 : 100,
  };
}

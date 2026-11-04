import type { LevelConfig } from '../src/content/types';
import { CONSTANTS, type GameConstants } from '../src/core/constants';
import { isInWater } from '../src/core/flight/flight';
import { createMission, step } from '../src/core/mission/mission';
import type { InputFrame, MineralState, MissionState } from '../src/core/mission/types';
import { groundY } from '../src/core/terrain/terrain';
import { applyLoadout } from '../src/meta/loadout';

const DT = 1 / 60;
const MAX_STEPS = 60 * 60 * 20;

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
}

export interface PilotResult {
  state: MissionState;
  log: string[];
  seconds: number;
  fuelLeftPercent: number;
}

function altitude(state: MissionState): number {
  const { x, y, z } = state.lander;
  return y - groundY(state.params.level, state.craters, x, z);
}

function brake(state: MissionState): InputFrame {
  return { ...IDLE, thrust: state.lander.vy < -Math.max(5, altitude(state) * 0.25) };
}

function steer(state: MissionState, dx: number, dz: number): Pick<InputFrame, 'moveX' | 'moveY'> {
  const { vx, vz } = state.lander;
  const distance = Math.hypot(dx, dz) || 1;
  const speed = Math.min(distance * 0.8, 12);
  const errorX = (dx / distance) * speed - vx;
  const errorZ = (dz / distance) * speed - vz;
  return {
    moveX: errorX > 1 ? 1 : errorX < -1 ? -1 : 0,
    moveY: errorZ > 1 ? -1 : errorZ < -1 ? 1 : 0,
  };
}

function fly(state: MissionState, target: MineralState): InputFrame {
  const c = state.constants;
  const { lander } = state;
  const dx = target.x - lander.x;
  const dz = target.z - lander.z;
  const distance = Math.hypot(dx, dz);
  const radarPressed = target.type === 'buried' && !target.detected && distance < 45;

  if (lander.parked) {
    const onSite = target.type === 'buried' && distance < 1.5 && !target.exposed;
    if (onSite) return { ...IDLE, laser: true };
    return { ...IDLE, thrust: true, thrustPressed: true, radarPressed };
  }

  const height = altitude(state);
  let thrust: boolean;
  if (isInWater(state.params.level, lander.y, c)) thrust = false;
  else if (distance > 5) thrust = lander.vy < (12 - height) * 0.5;
  else thrust = lander.vy < -Math.max(4, height * 0.4);

  return { ...IDLE, ...steer(state, dx, dz), thrust, radarPressed };
}

function decide(state: MissionState): InputFrame {
  switch (state.phase) {
    case 'DESCENT':
      return brake(state);
    case 'SURFACE': {
      const target = state.minerals
        .filter((mineral) => !mineral.collected)
        .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
      return target ? fly(state, target) : IDLE;
    }
    case 'ESCAPE':
      // Full thrust all the way, deliberately not optimal (spec 6.4).
      return { ...IDLE, thrust: true, thrustPressed: state.lander.parked };
    default:
      return IDLE;
  }
}

/** Plays a whole mission with no modules, through step() alone, with god mode in orbit. */
export function playMission(level: LevelConfig, options: PilotOptions): PilotResult {
  const constants = options.constants ?? CONSTANTS;
  let state = createMission(applyLoadout(level, [], [], constants), {
    orbitSeed: options.orbitSeed,
    collectedItems: [],
    orbitGod: true,
    constants,
  });
  const log: string[] = [];

  for (let i = 0; i < MAX_STEPS; i++) {
    const result = step(state, decide(state), DT);
    state = result.state;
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
  };
}

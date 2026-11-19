import type { LevelConfig } from '../src/content/types';
import { CONSTANTS } from '../src/core/constants';
import { createMission, step } from '../src/core/mission/mission';
import type { AsteroidState, InputFrame, MissionState } from '../src/core/mission/types';
import { applyLoadout } from '../src/meta/loadout';

/** The orbit seeds of spec 19.5, spaced as the reference pilot's. */
export const ORBIT_SEEDS = 20;
const ORBIT_SEED_STEP = 37;
const DT = 1 / 60;
/** How far ahead the pilot looks, and how often along it. */
const HORIZON = 1.2;
const SAMPLE = 0.1;
/** It decides every few steps, as a player's reaction would, and to keep CI fast. */
const DECIDE_EVERY = 3;
/** Clearance above this counts as safe, so the pilot does not run from far threats. */
const SAFE_CLEARANCE = 6;
/** Threats further ahead than this cannot reach the lander within the horizon. */
const LOOK_AHEAD = 200;
const MAX_STEPS = 60 * 200;

const MOVES = [-1, 0, 1] as const;
const IDLE: InputFrame = {
  moveX: 0,
  moveY: 0,
  thrust: false,
  thrustPressed: false,
  boost: false,
  laser: false,
  radarPressed: false,
};

interface Threat {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  /** A shard's capsule: its axis and half-length. */
  axis?: { x: number; y: number; z: number; half: number };
}

function asteroidThreat(asteroid: AsteroidState, speed: number): Threat {
  const stretch = asteroid.stretch ?? 1;
  return {
    x: asteroid.x,
    y: asteroid.y,
    z: asteroid.z,
    vx: asteroid.driftX,
    vy: asteroid.driftY,
    vz: speed + asteroid.driftZ,
    radius: asteroid.radius,
    ...(stretch > 1 &&
      asteroid.axisX !== undefined && {
        axis: {
          x: asteroid.axisX,
          y: asteroid.axisY ?? 0,
          z: asteroid.axisZ ?? 0,
          half: asteroid.radius * (stretch - 1),
        },
      }),
  };
}

/** Everything in the orbit that could touch the lander soon, moving in straight lines. */
function threatsOf(state: MissionState): Threat[] {
  const c = state.constants;
  const { orbit } = state;
  const threats: Threat[] = [];
  const near = (z: number) => z > -LOOK_AHEAD && z < c.ASTEROID_RECYCLE_Z;
  for (const a of orbit.asteroids) if (near(a.z)) threats.push(asteroidThreat(a, c.FORWARD_SPEED));
  for (const p of orbit.pirates) {
    if (p.active && near(p.z)) threats.push({ ...p, radius: c.PIRATE_HIT_RADIUS });
  }
  for (const f of orbit.fighters) {
    if (!f.active || !near(f.z)) continue;
    const dive = f.dive ?? { vx: 0, vy: 0, vz: 0 };
    threats.push({ x: f.x, y: f.y, z: f.z, ...dive, radius: c.PIRATE_HIT_RADIUS });
  }
  for (const b of orbit.bolts) {
    if (near(b.z)) threats.push({ ...b, radius: state.combat.BOLT_HIT_RADIUS });
  }
  return threats;
}

function gapTo(threat: Threat, t: number, x: number, y: number): number {
  let cx = threat.x + threat.vx * t;
  let cy = threat.y + threat.vy * t;
  let cz = threat.z + threat.vz * t;
  if (threat.axis) {
    const { axis } = threat;
    const along = Math.min(
      axis.half,
      Math.max(-axis.half, (x - cx) * axis.x + (y - cy) * axis.y + -cz * axis.z),
    );
    cx += axis.x * along;
    cy += axis.y * along;
    cz += axis.z * along;
  }
  return Math.hypot(x - cx, y - cy, cz) - threat.radius;
}

/** The narrowest gap the lander would keep over the horizon with one input held. */
function clearance(state: MissionState, threats: Threat[], moveX: number, moveY: number): number {
  const c = state.constants;
  let { x, vx, vy } = state.lander;
  let y = state.lander.y + c.LANDER_CENTER_HEIGHT;
  let narrowest = SAFE_CLEARANCE;
  const substeps = Math.round(SAMPLE / DT);
  for (let t = SAMPLE; t <= HORIZON + 1e-9; t += SAMPLE) {
    for (let i = 0; i < substeps; i++) {
      vx += (moveX * c.ORBIT_ACCEL - vx * c.ORBIT_DRAG) * DT;
      vy += (moveY * c.ORBIT_ACCEL - vy * c.ORBIT_DRAG) * DT;
      x += vx * DT;
      y += vy * DT;
    }
    for (const threat of threats) {
      narrowest = Math.min(narrowest, gapTo(threat, t, x, y) - c.LANDER_HIT_RADIUS);
    }
  }
  return narrowest;
}

/** The input with the widest clearance. On a tie it keeps the last one, then rests. */
export function chooseInput(state: MissionState, last: InputFrame): InputFrame {
  const threats = threatsOf(state);
  let best: Pick<InputFrame, 'moveX' | 'moveY'> = { moveX: last.moveX, moveY: last.moveY };
  let bestGap = clearance(state, threats, best.moveX, best.moveY);
  for (const moveX of MOVES) {
    for (const moveY of MOVES) {
      const gap = clearance(state, threats, moveX, moveY);
      const resting = moveX === 0 && moveY === 0;
      if (gap > bestGap + 1e-9 || (resting && gap >= SAFE_CLEARANCE && bestGap >= SAFE_CLEARANCE)) {
        best = { moveX, moveY };
        bestGap = gap;
      }
    }
  }
  return { ...IDLE, ...best };
}

export interface OrbitFlight {
  reachedEntry: boolean;
  hpLost: number;
  seconds: number;
}

/** Flies one orbit with the real constants, no modules and no god mode (spec 19.5). */
export function flyOrbit(
  level: LevelConfig,
  orbitSeed: number,
  options: { idle?: boolean } = {},
): OrbitFlight {
  let state = createMission(applyLoadout(level, [], [], CONSTANTS), {
    orbitSeed,
    collectedItems: [],
    constants: CONSTANTS,
  });
  const startHp = state.hp;
  let frame = IDLE;
  for (let i = 0; i < MAX_STEPS; i++) {
    if (state.phase === 'ORBIT' && !options.idle && i % DECIDE_EVERY === 0) {
      frame = chooseInput(state, frame);
    }
    state = step(state, state.phase === 'ORBIT' ? frame : IDLE, DT).state;
    if (state.phase !== 'DEPARTURE' && state.phase !== 'ORBIT') break;
  }
  return {
    reachedEntry: state.phase === 'ENTRY',
    hpLost: startHp - state.hp,
    seconds: state.time,
  };
}

export interface OrbitMeasurement {
  reachedEntry: number;
  meanHpLost: number;
  worstHpLost: number;
}

export function measureOrbit(level: LevelConfig): OrbitMeasurement {
  const flights = Array.from({ length: ORBIT_SEEDS }, (_, i) =>
    flyOrbit(level, (i + 1) * ORBIT_SEED_STEP),
  );
  return {
    reachedEntry: flights.filter((flight) => flight.reachedEntry).length,
    meanHpLost: flights.reduce((sum, flight) => sum + flight.hpLost, 0) / flights.length,
    worstHpLost: Math.max(...flights.map((flight) => flight.hpLost)),
  };
}

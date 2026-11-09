import type { LevelConfig } from '../../content/types';
import { TIME_EPSILON, WIND_NOISE, type GameConstants } from '../constants';
import type { GameEvent } from '../mission/events';
import { explode, failWithoutExplosion, loseHp, setPhase } from '../mission/transitions';
import type { InputFrame, MissionState } from '../mission/types';
import { groundY, planetNoise, seaHeight } from '../terrain/terrain';

export type LandingClass = 'safe' | 'hard' | 'crash';

export function impactOf(vy: number, vx: number, vz: number, c: GameConstants): number {
  return Math.hypot(vy, Math.hypot(vx, vz) * c.IMPACT_SIDE_FACTOR);
}

export function classifyLanding(impact: number, safe: number, crash: number): LandingClass {
  if (impact > crash) return 'crash';
  return impact > safe ? 'hard' : 'safe';
}

export function isInWater(level: LevelConfig, y: number, c: GameConstants): boolean {
  return level.liquid !== 'none' && y + c.WATER_LINE_OFFSET < seaHeight(level);
}

export function windAt(level: LevelConfig, time: number, factor: number): { x: number; z: number } {
  const n = WIND_NOISE;
  const angle = planetNoise(level, time * n.ANGLE_RATE, n.ANGLE_OFFSET) * Math.PI * 2;
  const variation = planetNoise(level, time * n.STRENGTH_RATE, n.STRENGTH_OFFSET);
  const strength = level.wind * factor * (n.STRENGTH_BASE + n.STRENGTH_VARIATION * variation);
  return { x: Math.cos(angle) * strength, z: Math.sin(angle) * strength };
}

/**
 * A gust adds its envelope to the wind, along the wind's current direction. The gyro
 * halves gusts as it halves wind, through the same factor (spec 18.4).
 */
function addGust(state: MissionState): void {
  const config = state.params.level.weather?.gusts;
  const gust = state.weather.gust;
  if (!config || !gust?.active) return;
  const extra =
    config.strength *
    Math.sin((Math.PI * gust.elapsed) / config.duration) *
    state.params.windFactor;
  const { wind } = state;
  const strength = Math.hypot(wind.x, wind.z);
  if (extra <= 0 || strength <= 0) return;
  wind.x += (wind.x / strength) * extra;
  wind.z += (wind.z / strength) * extra;
}

function stepInWater(state: MissionState, input: InputFrame, dt: number): void {
  const c = state.constants;
  const { lander } = state;
  const gravity = c.BASE_GRAVITY * state.params.level.gravity;
  const powered = state.battery > 0;
  lander.parked = false;

  if (powered && (input.thrust || input.moveX !== 0 || input.moveY !== 0)) {
    const burn =
      c.TURBINE_BURN * (state.params.level.liquid === 'acid' ? c.ACID_BURN_MULTIPLIER : 1);
    state.battery = Math.max(0, state.battery - burn * dt);
    state.propulsion = 'turbines';
  }
  const up = input.thrust && powered ? c.TURBINE_UP : 0;
  const side = powered ? c.TURBINE_ACCEL : 0;
  lander.vy += (-gravity * c.WATER_GRAVITY + up - c.WATER_DRAG * lander.vy) * dt;
  lander.vx += (input.moveX * side - c.WATER_DRAG * lander.vx) * dt;
  lander.vz += (-input.moveY * side - c.WATER_DRAG * lander.vz) * dt;
}

function stepInAir(state: MissionState, input: InputFrame, dt: number): void {
  const c = state.constants;
  const { lander, wind } = state;
  const gravity = c.BASE_GRAVITY * state.params.level.gravity;
  const thrust = input.thrust && state.fuel > 0;
  // During an engine fault, main thrust weakens and sideways thrust does nothing (spec 18.4).
  const faulty = state.weather.faultTime > 0;
  const thrustForce = c.THRUST * (faulty ? state.combat.ENGINE_FAULT_THRUST : 1);
  const side = !faulty && (input.moveX !== 0 || input.moveY !== 0) && state.fuel > 0;

  state.fuel = Math.max(
    0,
    state.fuel - ((thrust ? c.FUEL_BURN : 0) + (side ? c.SIDE_BURN : 0)) * dt,
  );
  if (thrust || side) state.propulsion = 'thrusters';

  const force = side ? c.H_ACCEL : 0;
  lander.vy += (-gravity + (thrust ? thrustForce : 0) - c.V_DRAG * lander.vy) * dt;
  lander.vx += (wind.x + input.moveX * force - c.H_DRAG * lander.vx) * dt;
  lander.vz += (wind.z - input.moveY * force - c.H_DRAG * lander.vz) * dt;
}

/** Returns true when the lander hops this step. */
function stepParked(state: MissionState, input: InputFrame, events: GameEvent[]): boolean {
  const c = state.constants;
  const { lander } = state;
  lander.vx = 0;
  lander.vy = 0;
  lander.vz = 0;
  if (input.thrustPressed && state.fuel > 0) {
    lander.parked = false;
    lander.vy = c.HOP_SPEED;
    state.fuel = Math.max(0, state.fuel - c.HOP_FUEL);
    events.push({ type: 'LiftedOff' });
    return true;
  }
  if ((input.moveX !== 0 || input.moveY !== 0) && !state.moveHeld) {
    events.push({ type: 'CannotDrive' });
  }
  return false;
}

function firstContact(state: MissionState, events: GameEvent[]): void {
  if (state.phase === 'DESCENT') setPhase(state, events, 'SURFACE');
}

function land(state: MissionState, ground: number, events: GameEvent[]): void {
  const c = state.constants;
  const { lander } = state;
  const { safeImpact, crashImpact } = state.params;
  const impact = impactOf(lander.vy, lander.vx, lander.vz, c);
  const landing = classifyLanding(impact, safeImpact, crashImpact);
  lander.vx = 0;
  lander.vy = 0;
  lander.vz = 0;
  lander.y = ground;
  lander.parked = true;

  if (landing === 'crash') {
    explode(state, events, 'crash');
    return;
  }
  events.push({ type: 'Landed', impact, hard: landing === 'hard' });
  if (landing === 'hard') loseHp(state, events, 'landing');
  if (state.hp > 0) firstContact(state, events);
}

/** Returns true when the lander rests on a lake bed. */
function touchLakeBed(state: MissionState, ground: number, events: GameEvent[]): boolean {
  const { lander } = state;
  if (lander.y > ground) return false;
  const speed = -lander.vy;
  lander.y = ground;
  lander.vy = Math.max(0, lander.vy);
  if (speed > state.params.safeImpact) loseHp(state, events, 'lake-bed');
  if (state.hp > 0) firstContact(state, events);
  return true;
}

function updateStranded(
  state: MissionState,
  onLakeBed: boolean,
  dt: number,
  events: GameEvent[],
): void {
  const c = state.constants;
  const outOfFuel = state.lander.parked && state.fuel <= 0;
  const outOfBattery = onLakeBed && state.battery <= 0;
  if (!outOfFuel && !outOfBattery) {
    state.strandedTime = 0;
    return;
  }
  state.strandedTime += dt;
  if (state.strandedTime + TIME_EPSILON >= c.STRANDED_TIMEOUT) {
    failWithoutExplosion(state, events, outOfFuel ? 'stranded' : 'battery');
  }
}

/** One step of flying, swimming or resting on the planet (spec 5.2 and 5.3). */
export function stepFlight(
  state: MissionState,
  input: InputFrame,
  dt: number,
  events: GameEvent[],
): void {
  const c = state.constants;
  const { level } = state.params;
  const { lander } = state;
  state.wind = windAt(level, state.time, state.params.windFactor);
  addGust(state);
  state.propulsion = null;

  const wasInWater = isInWater(level, lander.y, c);
  if (wasInWater) {
    stepInWater(state, input, dt);
  } else {
    // The night side has no solar charge (spec 18.4).
    if (!level.weather?.night) {
      state.battery = Math.min(state.params.battery, state.battery + c.SOLAR_CHARGE * dt);
    }
    const hopped = lander.parked && stepParked(state, input, events);
    if (!lander.parked && !hopped) stepInAir(state, input, dt);
  }
  state.moveHeld = input.moveX !== 0 || input.moveY !== 0;

  if (!lander.parked) {
    lander.x += lander.vx * dt;
    lander.y += lander.vy * dt;
    lander.z += lander.vz * dt;
  }

  const ground = groundY(level, state.craters, lander.x, lander.z);
  if (lander.parked) lander.y = ground; // Follows the floor of a crater being dug.

  const nowInWater = isInWater(level, lander.y, c);
  if (nowInWater !== wasInWater) events.push({ type: nowInWater ? 'Submerged' : 'Surfaced' });

  if (nowInWater && level.liquid === 'lava') {
    explode(state, events, 'lava');
    return;
  }

  let onLakeBed = false;
  if (nowInWater) onLakeBed = touchLakeBed(state, ground, events);
  else if (!lander.parked && lander.y <= ground) land(state, ground, events);

  if (state.phase !== 'EXPLODING') updateStranded(state, onLakeBed, dt, events);
}

import type { LevelConfig } from '../../content/types';
import { TIME_EPSILON, type CombatConstants } from '../constants';
import { isInWater } from '../flight/flight';
import type { GameEvent } from '../mission/events';
import { loseHp } from '../mission/transitions';
import type { MissionState, StrikeTimer, WeatherState } from '../mission/types';
import { nextRandom, randomBetween, type RandomState } from '../random';
import { digCrater } from '../terrain/terrain';

const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

function newTimer(rng: RandomState, interval: [number, number]): StrikeTimer {
  return { nextIn: randomBetween(rng, interval[0], interval[1]), warning: null };
}

/**
 * The weather of a new mission. Its generator is seeded by the level seed, never by the
 * orbit seed, so a player can learn the strikes of a planet (spec 18.4).
 */
export function createWeather(level: LevelConfig): WeatherState {
  const weather = level.weather;
  const rng: RandomState = { state: level.seed };
  return {
    rng,
    lightning: weather?.lightning ? newTimer(rng, weather.lightning.interval) : null,
    meteors: weather?.meteors ? newTimer(rng, weather.meteors.interval) : null,
    gust: weather?.gusts
      ? {
          nextIn: randomBetween(rng, weather.gusts.interval[0], weather.gusts.interval[1]),
          elapsed: 0,
          active: false,
        }
      : null,
    faultTime: 0,
  };
}

/** The radar radius under this sky: an ion storm shrinks it (spec 18.4). */
export function effectiveRadarRadius(state: MissionState): number {
  const factor = state.params.level.weather?.ionStorm ? state.combat.ION_RADAR_FACTOR : 1;
  return state.params.radarRadius * factor;
}

/** What an out-of-range radar distance rounds to (spec 18.4). */
export function radarRounding(state: MissionState): number {
  return state.params.level.weather?.ionStorm
    ? state.combat.ION_ROUNDING
    : state.constants.RADAR_ROUNDING;
}

/** How much the current gust adds to the wind right now (spec 18.4). */
export function gustStrength(state: MissionState): number {
  const config = state.params.level.weather?.gusts;
  const gust = state.weather.gust;
  if (!config || !gust?.active) return 0;
  return config.strength * Math.sin((Math.PI * gust.elapsed) / config.duration);
}

function landerDistance(state: MissionState, x: number, z: number): number {
  return Math.hypot(x - state.lander.x, z - state.lander.z);
}

/** Picks the next strike point: aimed at the lander, or scattered around it (spec 18.4). */
function choosePoint(state: MissionState, c: CombatConstants): { x: number; z: number } {
  const rng = state.weather.rng;
  const aimed = nextRandom(rng) < c.LIGHTNING_AIMED_CHANCE;
  const angle = nextRandom(rng) * Math.PI * 2;
  const radius = nextRandom(rng) * c.LIGHTNING_SCATTER;
  if (aimed) return { x: state.lander.x, z: state.lander.z };
  return {
    x: state.lander.x + Math.cos(angle) * radius,
    z: state.lander.z + Math.sin(angle) * radius,
  };
}

function strikeLightning(
  state: MissionState,
  at: { x: number; z: number },
  events: GameEvent[],
): void {
  const c = state.combat;
  const submerged = isInWater(state.params.level, state.lander.y, state.constants);
  const hit = !submerged && landerDistance(state, at.x, at.z) < c.LIGHTNING_RADIUS;
  events.push({ type: 'LightningStrike', x: at.x, z: at.z, hit });
  if (!hit) return;
  // A strike during a fault removes 1 HP, obeying invulnerability like every hit (spec 18.4).
  if (state.weather.faultTime > 0 && state.invulnerable <= 0) {
    state.invulnerable = state.constants.INVULNERABLE_TIME;
    loseHp(state, events, 'lightning');
  }
  // Insulated engines shorten the fault (spec 18.7).
  state.weather.faultTime = c.ENGINE_FAULT_TIME * (state.params.faultFactor ?? 1);
  events.push({ type: 'EngineFault' });
}

function strikeMeteor(
  state: MissionState,
  at: { x: number; z: number },
  events: GameEvent[],
): void {
  const c = state.combat;
  const g = state.constants;
  const submerged = isInWater(state.params.level, state.lander.y, g);
  const hit =
    !submerged && state.invulnerable <= 0 && landerDistance(state, at.x, at.z) < c.METEOR_RADIUS;
  events.push({ type: 'MeteorImpact', x: at.x, z: at.z, hit });
  // The crater follows the rules of digging (spec 5.4).
  state.craters = digCrater(
    state.craters,
    at.x,
    at.z,
    c.METEOR_CRATER_DEPTH,
    g.CRATER_RADIUS,
    g.CRATER_MERGE_DISTANCE,
  );
  if (!hit) return;
  state.invulnerable = g.INVULNERABLE_TIME;
  loseHp(state, events, 'meteor');
}

function stepStrikes(
  state: MissionState,
  kind: 'lightning' | 'meteor',
  dt: number,
  events: GameEvent[],
): void {
  const timer = kind === 'lightning' ? state.weather.lightning : state.weather.meteors;
  const config =
    kind === 'lightning'
      ? state.params.level.weather?.lightning
      : state.params.level.weather?.meteors;
  if (!timer || !config) return;

  if (timer.warning) {
    timer.warning = { ...timer.warning, timeLeft: countDown(timer.warning.timeLeft, dt) };
    if (timer.warning.timeLeft > 0) return;
    const at = timer.warning;
    timer.warning = null;
    if (kind === 'lightning') strikeLightning(state, at, events);
    else strikeMeteor(state, at, events);
    return;
  }

  timer.nextIn = countDown(timer.nextIn, dt);
  if (timer.nextIn > 0) return;
  const point = choosePoint(state, state.combat);
  // The storm sensor lengthens every warning (spec 18.7).
  const warning = state.combat.LIGHTNING_WARNING * (state.params.warningFactor ?? 1);
  timer.warning = { ...point, timeLeft: warning };
  timer.nextIn = randomBetween(state.weather.rng, config.interval[0], config.interval[1]);
  events.push({ type: 'StrikeWarning', kind, x: point.x, z: point.z });
}

function stepGust(state: MissionState, dt: number): void {
  const config = state.params.level.weather?.gusts;
  const gust = state.weather.gust;
  if (!config || !gust) return;
  if (gust.active) {
    gust.elapsed += dt;
    if (gust.elapsed + TIME_EPSILON >= config.duration) {
      gust.active = false;
      gust.elapsed = 0;
      gust.nextIn = randomBetween(state.weather.rng, config.interval[0], config.interval[1]);
    }
    return;
  }
  gust.nextIn = countDown(gust.nextIn, dt);
  if (gust.nextIn <= 0) {
    gust.active = true;
    gust.elapsed = 0;
  }
}

/**
 * One step of the sky: strikes, faults and gusts. Runs only in DESCENT, SURFACE and
 * ESCAPE, never in orbit (spec 18.4).
 */
export function stepWeather(state: MissionState, dt: number, events: GameEvent[]): void {
  const weather = state.weather;
  weather.faultTime = countDown(weather.faultTime, dt);
  stepGust(state, dt);
  stepStrikes(state, 'lightning', dt, events);
  if (state.phase === 'EXPLODING') return;
  stepStrikes(state, 'meteor', dt, events);
}

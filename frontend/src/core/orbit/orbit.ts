import type { GameConstants } from '../constants';
import type { GameEvent } from '../mission/events';
import { loseHp, setPhase } from '../mission/transitions';
import type {
  AsteroidState,
  DamageSource,
  InputFrame,
  MissionState,
  PirateState,
} from '../mission/types';
import { nextRandom, randomBetween, type RandomState } from '../random';

export function spheresTouch(
  ax: number,
  ay: number,
  az: number,
  aRadius: number,
  bx: number,
  by: number,
  bz: number,
  bRadius: number,
): boolean {
  return Math.hypot(ax - bx, ay - by, az - bz) < aRadius + bRadius;
}

/** Moves a value that left the field around the center to the opposite side. */
export function wrapAround(value: number, center: number, half: number): number {
  const offset = value - center;
  return Math.abs(offset) > half ? value - Math.sign(offset) * 2 * half : value;
}

export function spawnAsteroid(
  rng: RandomState,
  c: GameConstants,
  landerX: number,
  landerY: number,
  initial: boolean,
): AsteroidState {
  const aimed = nextRandom(rng) < c.AIMED_ASTEROID_CHANCE;
  const spreadX = aimed ? c.AIMED_ASTEROID_SPREAD : c.FIELD_HALF_X;
  const spreadY = aimed ? c.AIMED_ASTEROID_SPREAD : c.FIELD_HALF_Y;
  const nearZ = initial ? c.ASTEROID_SPAWN_Z_NEAR : c.ASTEROID_RESPAWN_Z_NEAR;
  const scale = randomBetween(rng, c.ASTEROID_SCALE_MIN, c.ASTEROID_SCALE_MAX);
  return {
    x: landerX + randomBetween(rng, -spreadX, spreadX),
    y: landerY + randomBetween(rng, -spreadY, spreadY),
    z: -randomBetween(rng, nearZ, c.ASTEROID_SPAWN_Z_FAR),
    scale,
    radius: scale * c.ASTEROID_RADIUS_FACTOR,
    driftX: randomBetween(rng, -c.ASTEROID_DRIFT_XY, c.ASTEROID_DRIFT_XY),
    driftY: randomBetween(rng, -c.ASTEROID_DRIFT_XY, c.ASTEROID_DRIFT_XY),
    driftZ: randomBetween(rng, -c.ASTEROID_DRIFT_Z, c.ASTEROID_DRIFT_Z),
  };
}

export function waitingPirate(rng: RandomState, c: GameConstants): PirateState {
  return {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    curve: 0,
    life: 0,
    timer: randomBetween(rng, c.PIRATE_FIRST_DELAY_MIN, c.PIRATE_FIRST_DELAY_MAX),
  };
}

export function spawnPirate(
  rng: RandomState,
  c: GameConstants,
  landerX: number,
  landerY: number,
): PirateState {
  const side = nextRandom(rng) < 0.5 ? -1 : 1;
  const x = landerX + side * randomBetween(rng, c.PIRATE_SPAWN_X_MIN, c.PIRATE_SPAWN_X_MAX);
  const y = landerY + randomBetween(rng, -c.PIRATE_SPAWN_Y, c.PIRATE_SPAWN_Y);
  const z = -randomBetween(rng, c.PIRATE_SPAWN_Z_MIN, c.PIRATE_SPAWN_Z_MAX);
  const dx = landerX + randomBetween(rng, -c.PIRATE_AIM_XY, c.PIRATE_AIM_XY) - x;
  const dy = landerY + randomBetween(rng, -c.PIRATE_AIM_XY, c.PIRATE_AIM_XY) - y;
  const dz = randomBetween(rng, -c.PIRATE_AIM_Z, c.PIRATE_AIM_Z) - z;
  const speed = randomBetween(rng, c.PIRATE_SPEED_MIN, c.PIRATE_SPEED_MAX) / Math.hypot(dx, dy, dz);
  return {
    active: true,
    x,
    y,
    z,
    vx: dx * speed,
    vy: dy * speed,
    vz: dz * speed,
    curve: randomBetween(rng, -c.PIRATE_CURVE, c.PIRATE_CURVE),
    life: 0,
    timer: 0,
  };
}

function hitLander(
  state: MissionState,
  events: GameEvent[],
  fromX: number,
  fromY: number,
  fromZ: number,
  source: DamageSource,
): void {
  const c = state.constants;
  const { lander } = state;
  const dx = lander.x - fromX;
  const dy = lander.y + c.LANDER_CENTER_HEIGHT - fromY;
  const length = Math.hypot(dx, dy, fromZ) || 1;
  lander.vx += (dx / length) * c.KNOCKBACK;
  lander.vy += (dy / length) * c.KNOCKBACK;
  state.invulnerable = c.INVULNERABLE_TIME;

  if (state.shieldCharges > 0) {
    state.shieldCharges -= 1;
    events.push({ type: 'ShieldAbsorbed', source, charges: state.shieldCharges });
  } else {
    loseHp(state, events, source);
  }
}

function canBeHit(state: MissionState): boolean {
  return !state.orbitGod && state.invulnerable <= 0 && state.phase === 'ORBIT';
}

function stepAsteroids(state: MissionState, events: GameEvent[], speed: number, dt: number): void {
  const c = state.constants;
  const { lander } = state;
  const centerY = lander.y + c.LANDER_CENTER_HEIGHT;
  state.orbit.asteroids = state.orbit.asteroids.map((asteroid) => {
    const z = asteroid.z + (speed + asteroid.driftZ) * dt;
    const x = wrapAround(asteroid.x + asteroid.driftX * dt, lander.x, c.FIELD_HALF_X);
    const y = wrapAround(asteroid.y + asteroid.driftY * dt, lander.y, c.FIELD_HALF_Y);
    if (z > c.ASTEROID_RECYCLE_Z) return spawnAsteroid(state.rng, c, lander.x, lander.y, false);
    if (
      canBeHit(state) &&
      spheresTouch(x, y, z, asteroid.radius, lander.x, centerY, 0, c.LANDER_HIT_RADIUS)
    ) {
      hitLander(state, events, x, y, z, 'asteroid');
      return spawnAsteroid(state.rng, c, lander.x, lander.y, false);
    }
    return { ...asteroid, x, y, z };
  });
}

function stepPirates(state: MissionState, events: GameEvent[], progress: number, dt: number): void {
  const c = state.constants;
  const { lander } = state;
  const centerY = lander.y + c.LANDER_CENTER_HEIGHT;
  state.orbit.pirates = state.orbit.pirates.map((pirate) => {
    if (!pirate.active) {
      const timer = pirate.timer - dt;
      if (timer <= 0 && progress < c.PIRATE_SPAWN_END) {
        return spawnPirate(state.rng, c, lander.x, lander.y);
      }
      return { ...pirate, timer };
    }
    const life = pirate.life + dt;
    const x = pirate.x + pirate.vx * dt;
    const y = pirate.y + pirate.vy * dt + Math.sin(life * c.PIRATE_CURVE_RATE) * pirate.curve * dt;
    const z = pirate.z + pirate.vz * dt;
    if (z > c.PIRATE_RECYCLE_Z || life > c.PIRATE_MAX_LIFE) {
      const timer = randomBetween(
        state.rng,
        c.PIRATE_RESPAWN_DELAY_MIN,
        c.PIRATE_RESPAWN_DELAY_MAX,
      );
      return { ...pirate, active: false, timer };
    }
    if (
      canBeHit(state) &&
      spheresTouch(x, y, z, c.PIRATE_HIT_RADIUS, lander.x, centerY, 0, c.LANDER_HIT_RADIUS)
    ) {
      hitLander(state, events, x, y, z, 'pirate');
      const timer = randomBetween(state.rng, c.PIRATE_HIT_DELAY_MIN, c.PIRATE_HIT_DELAY_MAX);
      return { ...pirate, active: false, timer };
    }
    return { ...pirate, x, y, z, life };
  });
}

function startEntry(state: MissionState, events: GameEvent[]): void {
  const c = state.constants;
  state.orbit.asteroids = [];
  state.orbit.pirates = [];
  state.boosting = false;
  state.lander = {
    x: 0,
    y: c.START_ALTITUDE,
    z: 0,
    vx: 0,
    vy: -c.ENTRY_SPEED,
    vz: 0,
    parked: false,
  };
  setPhase(state, events, 'ENTRY');
}

export function stepOrbit(
  state: MissionState,
  input: InputFrame,
  dt: number,
  events: GameEvent[],
): void {
  const c = state.constants;
  const { lander, orbit } = state;
  state.boosting = input.boost;
  const speed = c.FORWARD_SPEED * (input.boost ? c.BOOST_MULTIPLIER : 1);
  orbit.distance += speed * dt;
  const progress = Math.min(1, orbit.distance / orbit.goal);

  const moveUp = Math.min(1, input.moveY + (input.thrust ? 1 : 0));
  lander.vx += (input.moveX * c.ORBIT_ACCEL - lander.vx * c.ORBIT_DRAG) * dt;
  lander.vy += (moveUp * c.ORBIT_ACCEL - lander.vy * c.ORBIT_DRAG) * dt;
  lander.x += lander.vx * dt;
  lander.y += lander.vy * dt;

  stepAsteroids(state, events, speed, dt);
  stepPirates(state, events, progress, dt);

  if (state.phase === 'ORBIT' && progress >= 1) startEntry(state, events);
}

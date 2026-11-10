import { TIME_EPSILON, type CombatConstants, type GameConstants } from '../constants';
import type { GameEvent } from '../mission/events';
import { loseHp, setPhase } from '../mission/transitions';
import type {
  AsteroidState,
  BoltState,
  DamageSource,
  FighterState,
  InputFrame,
  MissionState,
  PirateState,
  Point,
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

/** A fighter waiting in its pool, with the pirates' first delay (spec 18.5). */
export function waitingFighter(rng: RandomState, c: GameConstants): FighterState {
  return {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    postX: 0,
    postY: 0,
    life: 0,
    timer: randomBetween(rng, c.PIRATE_FIRST_DELAY_MIN, c.PIRATE_FIRST_DELAY_MAX),
    cooldown: 0,
    charge: 0,
    lock: null,
  };
}

export function spawnFighter(
  rng: RandomState,
  k: CombatConstants,
  landerX: number,
  landerY: number,
): FighterState {
  // Off the lander's line, so that it is never hidden behind it (spec 18.5).
  const angle = randomBetween(rng, 0, Math.PI * 2);
  const distance = randomBetween(rng, k.FIGHTER_POST_MIN, k.FIGHTER_SPAWN_XY);
  const postX = Math.cos(angle) * distance;
  const postY = Math.sin(angle) * distance;
  return {
    active: true,
    x: landerX + postX,
    y: landerY + postY,
    z: -randomBetween(rng, k.FIGHTER_SPAWN_Z_MIN, k.FIGHTER_SPAWN_Z_MAX),
    postX,
    postY,
    life: 0,
    timer: 0,
    cooldown: randomBetween(rng, k.FIGHTER_COOLDOWN_MIN, k.FIGHTER_COOLDOWN_MAX),
    charge: 0,
    lock: null,
  };
}

/** Where a point moving from one place to another came within a radius of a center, if it did. */
function sweptContact(from: Point, to: Point, center: Point, radius: number): Point | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const lengthSquared = dx * dx + dy * dy + dz * dz;
  const along =
    lengthSquared === 0
      ? 0
      : ((center.x - from.x) * dx + (center.y - from.y) * dy + (center.z - from.z) * dz) /
        lengthSquared;
  const t = Math.min(1, Math.max(0, along));
  const closest = { x: from.x + dx * t, y: from.y + dy * t, z: from.z + dz * t };
  const gap = Math.hypot(closest.x - center.x, closest.y - center.y, closest.z - center.z);
  return gap < radius ? closest : null;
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

const towards = (value: number, target: number, step: number) =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

function fighterLeaves(state: MissionState, fighter: FighterState, hit: boolean): FighterState {
  const c = state.constants;
  const timer = hit
    ? randomBetween(state.rng, c.PIRATE_HIT_DELAY_MIN, c.PIRATE_HIT_DELAY_MAX)
    : randomBetween(state.rng, c.PIRATE_RESPAWN_DELAY_MIN, c.PIRATE_RESPAWN_DELAY_MAX);
  return { ...fighter, active: false, charge: 0, lock: null, timer };
}

function fire(state: MissionState, fighter: FighterState, lock: Point): BoltState {
  const dx = lock.x - fighter.x;
  const dy = lock.y - fighter.y;
  const dz = lock.z - fighter.z;
  const scale = state.combat.FIGHTER_BOLT_SPEED / (Math.hypot(dx, dy, dz) || 1);
  return {
    x: fighter.x,
    y: fighter.y,
    z: fighter.z,
    vx: dx * scale,
    vy: dy * scale,
    vz: dz * scale,
  };
}

/** Fighters enter, hold ahead of the lander, charge and fire bolts (spec 18.5). */
function stepFighters(
  state: MissionState,
  events: GameEvent[],
  progress: number,
  speed: number,
  dt: number,
): void {
  const c = state.constants;
  const k = state.combat;
  const { lander } = state;
  const center = { x: lander.x, y: lander.y + c.LANDER_CENTER_HEIGHT, z: lander.z };
  const hold = -k.FIGHTER_HOLD_Z;
  const fired: BoltState[] = [];

  state.orbit.fighters = state.orbit.fighters.map((fighter, index) => {
    if (!fighter.active) {
      const timer = fighter.timer - dt;
      if (timer <= 0 && progress < c.PIRATE_SPAWN_END) {
        return spawnFighter(state.rng, k, lander.x, lander.y);
      }
      return { ...fighter, timer };
    }
    const life = fighter.life + dt;
    if (life > k.FIGHTER_MAX_LIFE) return fighterLeaves(state, fighter, false);

    // It closes at the orbit's speed, and then keeps its distance.
    const z = fighter.z < hold ? Math.min(hold, fighter.z + speed * dt) : fighter.z;
    const track = k.FIGHTER_TRACK_SPEED * dt;
    const next: FighterState = {
      ...fighter,
      x: towards(fighter.x, center.x + fighter.postX, track),
      y: towards(fighter.y, center.y + fighter.postY, track),
      z,
      life,
    };
    if (
      canBeHit(state) &&
      spheresTouch(
        next.x,
        next.y,
        z,
        c.PIRATE_HIT_RADIUS,
        center.x,
        center.y,
        0,
        c.LANDER_HIT_RADIUS,
      )
    ) {
      hitLander(state, events, next.x, next.y, z, 'pirate');
      return fighterLeaves(state, fighter, true);
    }

    if (next.charge > 0) {
      next.charge = countDown(next.charge, dt);
      if (next.charge > 0) return next;
      fired.push(fire(state, next, next.lock ?? center));
      events.push({ type: 'FighterFired', index });
      next.lock = null;
      next.cooldown = randomBetween(state.rng, k.FIGHTER_COOLDOWN_MIN, k.FIGHTER_COOLDOWN_MAX);
      return next;
    }
    next.cooldown = countDown(next.cooldown, dt);
    if (next.cooldown <= 0 && z >= hold) {
      next.charge = k.FIGHTER_CHARGE;
      next.lock = { ...center };
      events.push({ type: 'FighterCharging', index });
    }
    return next;
  });
  if (fired.length > 0) state.orbit.bolts = [...state.orbit.bolts, ...fired];
}

/** Bolts fly straight. One that touches the lander counts as an orbit collision. */
function stepBolts(state: MissionState, events: GameEvent[], dt: number): void {
  if (state.orbit.bolts.length === 0) return;
  const c = state.constants;
  const { lander } = state;
  const center = { x: lander.x, y: lander.y + c.LANDER_CENTER_HEIGHT, z: lander.z };
  const radius = state.combat.BOLT_HIT_RADIUS + c.LANDER_HIT_RADIUS;
  const kept: BoltState[] = [];
  for (const bolt of state.orbit.bolts) {
    const to = { x: bolt.x + bolt.vx * dt, y: bolt.y + bolt.vy * dt, z: bolt.z + bolt.vz * dt };
    // A bolt moves 2 u in a step, so the whole path is tested, not only where it ends.
    const contact = canBeHit(state) ? sweptContact(bolt, to, center, radius) : null;
    if (contact) {
      hitLander(state, events, contact.x, contact.y, contact.z, 'bolt');
      continue;
    }
    if (to.z <= c.PIRATE_RECYCLE_Z) kept.push({ ...bolt, ...to });
  }
  state.orbit.bolts = kept;
}

function startEntry(state: MissionState, events: GameEvent[]): void {
  const c = state.constants;
  state.orbit.asteroids = [];
  state.orbit.pirates = [];
  state.orbit.fighters = [];
  state.orbit.bolts = [];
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
  stepBolts(state, events, dt);
  stepFighters(state, events, progress, speed, dt);

  if (state.phase === 'ORBIT' && progress >= 1) startEntry(state, events);
}

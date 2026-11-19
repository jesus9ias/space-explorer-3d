import type { AsteroidKind, AsteroidMix } from '../../content/types';
import {
  ORBIT_VARIETY,
  TIME_EPSILON,
  type AsteroidKinds,
  type CombatConstants,
  type GameConstants,
} from '../constants';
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

/** Draws a kind by the weights of a mix (spec 19.1). */
function drawKind(rng: RandomState, mix: AsteroidMix): AsteroidKind {
  const entries = (Object.entries(mix) as [AsteroidKind, number][]).filter(([, w]) => w > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = nextRandom(rng) * total;
  for (const [kind, weight] of entries) {
    roll -= weight;
    if (roll < 0) return kind;
  }
  return entries[entries.length - 1]![0];
}

/**
 * An asteroid ahead of the lander. With no mix it is the rock of spec 5.1, with the same draws.
 * With a mix it is of a kind drawn from it (spec 19.1).
 */
export function spawnAsteroid(
  rng: RandomState,
  c: GameConstants,
  landerX: number,
  landerY: number,
  initial: boolean,
  mix?: AsteroidMix,
  kinds: AsteroidKinds = ORBIT_VARIETY.ASTEROID_KINDS,
): AsteroidState {
  if (mix) return spawnAsteroidOfKind(rng, c, landerX, landerY, initial, drawKind(rng, mix), kinds);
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

function spawnAsteroidOfKind(
  rng: RandomState,
  c: GameConstants,
  landerX: number,
  landerY: number,
  initial: boolean,
  kind: AsteroidKind,
  kinds: AsteroidKinds,
): AsteroidState {
  const k = kinds[kind];
  const aimed = nextRandom(rng) < c.AIMED_ASTEROID_CHANCE;
  const spreadX = aimed ? c.AIMED_ASTEROID_SPREAD : c.FIELD_HALF_X;
  const spreadY = aimed ? c.AIMED_ASTEROID_SPREAD : c.FIELD_HALF_Y;
  const nearZ = initial ? c.ASTEROID_SPAWN_Z_NEAR : c.ASTEROID_RESPAWN_Z_NEAR;
  const scale = randomBetween(rng, k.scaleMin, k.scaleMax);
  const asteroid: AsteroidState = {
    kind,
    x: landerX + randomBetween(rng, -spreadX, spreadX),
    y: landerY + randomBetween(rng, -spreadY, spreadY),
    z: -randomBetween(rng, nearZ, c.ASTEROID_SPAWN_Z_FAR),
    scale,
    radius: scale * c.ASTEROID_RADIUS_FACTOR,
    driftX: randomBetween(rng, -k.driftXY, k.driftXY),
    driftY: randomBetween(rng, -k.driftXY, k.driftXY),
    driftZ: randomBetween(rng, k.driftZMin, k.driftZMax),
  };
  if (k.stretch === 1) return asteroid;

  // A shard crosses on X or Y, and lies along a fixed axis of its own.
  const cross = randomBetween(rng, k.crossMin, k.crossMax) * (nextRandom(rng) < 0.5 ? -1 : 1);
  if (nextRandom(rng) < 0.5) asteroid.driftX = cross;
  else asteroid.driftY = cross;
  const axisZ = randomBetween(rng, -1, 1);
  const angle = randomBetween(rng, 0, Math.PI * 2);
  const ring = Math.sqrt(1 - axisZ * axisZ);
  return {
    ...asteroid,
    stretch: k.stretch,
    axisX: ring * Math.cos(angle),
    axisY: ring * Math.sin(angle),
    axisZ,
  };
}

/** Whether an asteroid touches a sphere. A shard is a capsule along its axis (spec 19.1). */
export function asteroidTouches(
  asteroid: AsteroidState,
  x: number,
  y: number,
  z: number,
  radius: number,
): boolean {
  const stretch = asteroid.stretch ?? 1;
  if (stretch <= 1 || asteroid.axisX === undefined) {
    return spheresTouch(asteroid.x, asteroid.y, asteroid.z, asteroid.radius, x, y, z, radius);
  }
  const ax = asteroid.axisX;
  const ay = asteroid.axisY ?? 0;
  const az = asteroid.axisZ ?? 0;
  const half = asteroid.radius * (stretch - 1);
  const projected = (x - asteroid.x) * ax + (y - asteroid.y) * ay + (z - asteroid.z) * az;
  const along = Math.min(half, Math.max(-half, projected));
  return spheresTouch(
    asteroid.x + ax * along,
    asteroid.y + ay * along,
    asteroid.z + az * along,
    asteroid.radius,
    x,
    y,
    z,
    radius,
  );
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
  forcedSide?: number,
): PirateState {
  const side = forcedSide ?? (nextRandom(rng) < 0.5 ? -1 : 1);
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

/** A post beside the lander, off its line, so that a fighter is never hidden behind it. */
function drawPost(rng: RandomState, k: CombatConstants): { postX: number; postY: number } {
  const angle = randomBetween(rng, 0, Math.PI * 2);
  const distance = randomBetween(rng, k.FIGHTER_POST_MIN, k.FIGHTER_SPAWN_XY);
  return { postX: Math.cos(angle) * distance, postY: Math.sin(angle) * distance };
}

export function spawnFighter(
  rng: RandomState,
  k: CombatConstants,
  landerX: number,
  landerY: number,
  cooldownFactor = 1,
): FighterState {
  // Off the lander's line, so that it is never hidden behind it (spec 18.5).
  const { postX, postY } = drawPost(rng, k);
  return {
    active: true,
    x: landerX + postX,
    y: landerY + postY,
    z: -randomBetween(rng, k.FIGHTER_SPAWN_Z_MIN, k.FIGHTER_SPAWN_Z_MAX),
    postX,
    postY,
    life: 0,
    timer: 0,
    cooldown: randomBetween(rng, k.FIGHTER_COOLDOWN_MIN, k.FIGHTER_COOLDOWN_MAX) * cooldownFactor,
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
  const { asteroidMix } = state.params.level.orbit;
  const respawn = () =>
    spawnAsteroid(
      state.rng,
      c,
      lander.x,
      lander.y,
      false,
      asteroidMix,
      state.variety.ASTEROID_KINDS,
    );
  state.orbit.asteroids = state.orbit.asteroids.map((asteroid) => {
    const z = asteroid.z + (speed + asteroid.driftZ) * dt;
    const x = wrapAround(asteroid.x + asteroid.driftX * dt, lander.x, c.FIELD_HALF_X);
    const y = wrapAround(asteroid.y + asteroid.driftY * dt, lander.y, c.FIELD_HALF_Y);
    if (z > c.ASTEROID_RECYCLE_Z) return respawn();
    const moved = { ...asteroid, x, y, z };
    if (canBeHit(state) && asteroidTouches(moved, lander.x, centerY, 0, c.LANDER_HIT_RADIUS)) {
      hitLander(state, events, x, y, z, 'asteroid');
      return respawn();
    }
    return moved;
  });
}

const aggressionOf = (state: MissionState) => state.params.level.orbit.aggression ?? 0;

interface Velocity {
  vx: number;
  vy: number;
  vz: number;
}

/** Turns a velocity toward a point by at most an angle, keeping its speed (spec 19.2). */
function turnToward(velocity: Velocity, from: Point, to: Point, maxAngle: number): Velocity {
  const speed = Math.hypot(velocity.vx, velocity.vy, velocity.vz);
  const gap = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  if (speed === 0 || gap === 0) return velocity;
  const u = { x: velocity.vx / speed, y: velocity.vy / speed, z: velocity.vz / speed };
  const d = { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap, z: (to.z - from.z) / gap };
  const cos = Math.min(1, Math.max(-1, u.x * d.x + u.y * d.y + u.z * d.z));
  if (Math.acos(cos) <= maxAngle) return { vx: d.x * speed, vy: d.y * speed, vz: d.z * speed };
  // The part of the wanted direction square to the current one, to turn by maxAngle toward it.
  const w = { x: d.x - u.x * cos, y: d.y - u.y * cos, z: d.z - u.z * cos };
  const across = Math.sin(maxAngle) / (Math.hypot(w.x, w.y, w.z) || 1);
  const along = Math.cos(maxAngle);
  return {
    vx: (u.x * along + w.x * across) * speed,
    vy: (u.y * along + w.y * across) * speed,
    vz: (u.z * along + w.z * across) * speed,
  };
}

/** The first pirate waiting joins one that just entered, from the other side (spec 19.2). */
function sendPartner(state: MissionState, from: number, side: number): void {
  const { pirates } = state.orbit;
  const partner = pirates.findIndex(
    (pirate, index) => index !== from && !pirate.active && pirate.pairSide === undefined,
  );
  if (partner < 0) return;
  pirates[partner] = {
    ...pirates[partner]!,
    timer: state.variety.PIRATE_PAIR_DELAY,
    pairSide: -side,
  };
}

function stepPirates(state: MissionState, events: GameEvent[], progress: number, dt: number): void {
  const c = state.constants;
  const v = state.variety;
  const { lander } = state;
  const centerY = lander.y + c.LANDER_CENTER_HEIGHT;
  const aggression = aggressionOf(state);
  const pairs: { index: number; side: number }[] = [];

  state.orbit.pirates = state.orbit.pirates.map((pirate, index) => {
    if (!pirate.active) {
      const timer = pirate.timer - dt;
      if (timer <= 0 && progress < c.PIRATE_SPAWN_END) {
        const spawned = spawnPirate(state.rng, c, lander.x, lander.y, pirate.pairSide);
        if (pirate.pairSide === undefined && aggression >= v.PIRATE_PAIR_AGGRESSION) {
          pairs.push({ index, side: Math.sign(spawned.x - lander.x) });
        }
        return spawned;
      }
      return { ...pirate, timer };
    }
    let velocity: Velocity = { vx: pirate.vx, vy: pirate.vy, vz: pirate.vz };
    // A hunter turns toward where the lander is going, until it is too close to turn (spec 19.2).
    if (aggression > 0 && pirate.z < -v.PIRATE_BREAK_Z) {
      const speed = Math.hypot(pirate.vx, pirate.vy, pirate.vz) || 1;
      const reach = Math.hypot(lander.x - pirate.x, centerY - pirate.y, pirate.z) / speed;
      const lead = Math.min(v.PIRATE_LEAD_MAX, reach);
      const target = { x: lander.x + lander.vx * lead, y: centerY + lander.vy * lead, z: 0 };
      velocity = turnToward(velocity, pirate, target, aggression * v.PIRATE_TURN_RATE * dt);
    }
    const life = pirate.life + dt;
    const x = pirate.x + velocity.vx * dt;
    const y =
      pirate.y + velocity.vy * dt + Math.sin(life * c.PIRATE_CURVE_RATE) * pirate.curve * dt;
    const z = pirate.z + velocity.vz * dt;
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
    return { ...pirate, ...velocity, x, y, z, life };
  });
  for (const { index, side } of pairs) sendPartner(state, index, side);
}

const towards = (value: number, target: number, step: number) =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

function fighterLeaves(state: MissionState, fighter: FighterState, hit: boolean): FighterState {
  const c = state.constants;
  const timer = hit
    ? randomBetween(state.rng, c.PIRATE_HIT_DELAY_MIN, c.PIRATE_HIT_DELAY_MAX)
    : randomBetween(state.rng, c.PIRATE_RESPAWN_DELAY_MIN, c.PIRATE_RESPAWN_DELAY_MAX);
  const { dive: _dive, ...rest } = fighter;
  return { ...rest, active: false, charge: 0, lock: null, timer };
}

function boltAt(state: MissionState, fighter: FighterState, target: Point): BoltState {
  const dx = target.x - fighter.x;
  const dy = target.y - fighter.y;
  const dz = target.z - fighter.z;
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

/** One bolt at the lock, or a fan spread on X around it at the fan aggression (spec 19.2). */
function fire(state: MissionState, fighter: FighterState, lock: Point): BoltState[] {
  const v = state.variety;
  if (aggressionOf(state) < v.FIGHTER_FAN_AGGRESSION) return [boltAt(state, fighter, lock)];
  const middle = (v.FIGHTER_FAN_BOLTS - 1) / 2;
  return Array.from({ length: v.FIGHTER_FAN_BOLTS }, (_, i) =>
    boltAt(state, fighter, { ...lock, x: lock.x + (i - middle) * v.FIGHTER_FAN_SPREAD }),
  );
}

function fighterTouches(state: MissionState, fighter: FighterState, center: Point): boolean {
  const c = state.constants;
  return (
    canBeHit(state) &&
    spheresTouch(
      fighter.x,
      fighter.y,
      fighter.z,
      c.PIRATE_HIT_RADIUS,
      center.x,
      center.y,
      0,
      c.LANDER_HIT_RADIUS,
    )
  );
}

/** A fighter at the end of its life flies straight at the lander, until it is behind (spec 19.2). */
function stepDive(
  state: MissionState,
  events: GameEvent[],
  fighter: FighterState,
  dive: Velocity,
  center: Point,
  dt: number,
): FighterState {
  const next = {
    ...fighter,
    x: fighter.x + dive.vx * dt,
    y: fighter.y + dive.vy * dt,
    z: fighter.z + dive.vz * dt,
    life: fighter.life + dt,
  };
  if (next.z > state.constants.PIRATE_RECYCLE_Z) return fighterLeaves(state, next, false);
  if (fighterTouches(state, next, center)) {
    hitLander(state, events, next.x, next.y, next.z, 'pirate');
    return fighterLeaves(state, next, true);
  }
  return next;
}

function startDive(fighter: FighterState, center: Point, speed: number): FighterState {
  const dx = center.x - fighter.x;
  const dy = center.y - fighter.y;
  const dz = center.z - fighter.z;
  const scale = speed / (Math.hypot(dx, dy, dz) || 1);
  return {
    ...fighter,
    charge: 0,
    lock: null,
    dive: { vx: dx * scale, vy: dy * scale, vz: dz * scale },
  };
}

/** Fighters enter, hold ahead of the lander, charge and fire bolts (spec 18.5, 19.2). */
function stepFighters(
  state: MissionState,
  events: GameEvent[],
  progress: number,
  speed: number,
  dt: number,
): void {
  const c = state.constants;
  const k = state.combat;
  const v = state.variety;
  const { lander } = state;
  const aggression = aggressionOf(state);
  const cooldownFactor = 1 - aggression * v.FIGHTER_COOLDOWN_CUT;
  const center = { x: lander.x, y: lander.y + c.LANDER_CENTER_HEIGHT, z: lander.z };
  const hold = -k.FIGHTER_HOLD_Z;
  const fired: BoltState[] = [];

  state.orbit.fighters = state.orbit.fighters.map((fighter, index) => {
    if (!fighter.active) {
      const timer = fighter.timer - dt;
      if (timer <= 0 && progress < c.PIRATE_SPAWN_END) {
        return spawnFighter(state.rng, k, lander.x, lander.y, cooldownFactor);
      }
      return { ...fighter, timer };
    }
    if (fighter.dive) return stepDive(state, events, fighter, fighter.dive, center, dt);
    const life = fighter.life + dt;
    if (life > k.FIGHTER_MAX_LIFE) {
      if (aggression < v.FIGHTER_DIVE_AGGRESSION) return fighterLeaves(state, fighter, false);
      events.push({ type: 'FighterDiving', index });
      return startDive({ ...fighter, life }, center, v.FIGHTER_DIVE_SPEED);
    }

    // It closes at the orbit's speed, and then keeps its distance.
    const z = fighter.z < hold ? Math.min(hold, fighter.z + speed * dt) : fighter.z;
    const track = k.FIGHTER_TRACK_SPEED * (1 + aggression * v.FIGHTER_TRACK_BOOST) * dt;
    const next: FighterState = {
      ...fighter,
      x: towards(fighter.x, center.x + fighter.postX, track),
      y: towards(fighter.y, center.y + fighter.postY, track),
      z,
      life,
    };
    if (fighterTouches(state, next, center)) {
      hitLander(state, events, next.x, next.y, z, 'pirate');
      return fighterLeaves(state, fighter, true);
    }

    if (next.charge > 0) {
      next.charge = countDown(next.charge, dt);
      if (next.charge > 0) return next;
      fired.push(...fire(state, next, next.lock ?? center));
      events.push({ type: 'FighterFired', index });
      next.lock = null;
      next.cooldown =
        randomBetween(state.rng, k.FIGHTER_COOLDOWN_MIN, k.FIGHTER_COOLDOWN_MAX) * cooldownFactor;
      // A hunter does not wait where it fired from (spec 19.2).
      if (aggression > 0) Object.assign(next, drawPost(state.rng, k));
      return next;
    }
    next.cooldown = countDown(next.cooldown, dt);
    if (next.cooldown <= 0 && z >= hold) {
      next.charge = k.FIGHTER_CHARGE;
      // A hunter aims where the lander will be when its bolt arrives (spec 19.2).
      const distance = Math.hypot(next.x - center.x, next.y - center.y, z - center.z);
      const lead = aggression * (k.FIGHTER_CHARGE + distance / k.FIGHTER_BOLT_SPEED);
      next.lock = { x: center.x + lander.vx * lead, y: center.y + lander.vy * lead, z: center.z };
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

import { TIME_EPSILON } from '../constants';
import { isInWater } from '../flight/flight';
import type { GameEvent } from '../mission/events';
import type { AlienState, MissionState, Point, WarlordState } from '../mission/types';
import { groundY } from '../terrain/terrain';
import {
  clear,
  countDown,
  distance,
  landerCenter,
  lowerOnGround,
  placeDrone,
  takeShot,
} from './shared';

/** The lander's target when it locks on the Warlord. */
export const WARLORD_TARGET = 'warlord';

/** Shards that make the disruptor (spec 18.6). */
export const SHARDS_NEEDED = 3;

/** m/s under which the lander is taken as still, and the volley spreads across the sight line. */
const STILL_SPEED = 1e-3;

const DRONE_PREFIX = 'warlord.drone-';

function releaseDrones(state: MissionState): void {
  const { lander } = state;
  const c = state.combat;
  const count = state.bossConstants.BOSS_DRONES;
  const released = state.aliens.filter((alien) => alien.id.startsWith(DRONE_PREFIX)).length;
  for (let i = 0; i < count; i++) {
    const drone: AlienState = {
      id: `${DRONE_PREFIX}${released + i + 1}`,
      kind: 'drone',
      x: lander.x,
      y: 0,
      z: lander.z,
      // They guard where the lander was (spec 18.8).
      homeX: lander.x,
      homeZ: lander.z,
      angle: (i / count) * Math.PI * 2,
      hp: c.ALIEN_KINDS.drone.hp,
      alive: true,
      cooldown: 0,
      charge: 0,
      lock: null,
      drop: null,
    };
    placeDrone(drone, state.params.level, c);
    state.aliens.push(drone);
  }
}

/** When level 24 enters ESCAPE, the Warlord comes in beyond the lander (spec 18.8). */
function arrive(state: MissionState, events: GameEvent[]): void {
  const b = state.bossConstants;
  const { lander } = state;
  const out = Math.hypot(lander.x, lander.z);
  const dirX = out > 0 ? lander.x / out : 1;
  const dirZ = out > 0 ? lander.z / out : 0;
  state.warlord = {
    x: lander.x + dirX * b.BOSS_DISTANCE,
    y: state.constants.START_ALTITUDE,
    z: lander.z + dirZ * b.BOSS_DISTANCE,
    hp: b.BOSS_HP,
    alive: true,
    arriving: b.BOSS_ARRIVAL_TIME,
    shieldDown: 0,
    disruptorCooldown: 0,
    cooldown: 0,
    charge: 0,
    locks: null,
    enraged: false,
    scattering: false,
  };
  events.push({ type: 'BossArrived' });
  releaseDrones(state);
}

function hoverHeight(state: MissionState, warlord: WarlordState): number {
  const ground = groundY(state.params.level, state.craters, warlord.x, warlord.z);
  return ground + state.bossConstants.BOSS_ALTITUDE;
}

/** Down from the escape altitude, then after the lander, never backing away. */
function move(state: MissionState, warlord: WarlordState, dt: number): void {
  const b = state.bossConstants;
  if (warlord.arriving > 0) {
    warlord.arriving = countDown(warlord.arriving, dt);
    const floor = hoverHeight(state, warlord);
    const left = warlord.arriving / b.BOSS_ARRIVAL_TIME;
    warlord.y = floor + (state.constants.START_ALTITUDE - floor) * left;
    return;
  }
  const dx = state.lander.x - warlord.x;
  const dz = state.lander.z - warlord.z;
  const gap = Math.hypot(dx, dz);
  if (gap > b.BOSS_DISTANCE) {
    const step = Math.min(b.BOSS_SPEED * dt, gap - b.BOSS_DISTANCE);
    warlord.x += (dx / gap) * step;
    warlord.z += (dz / gap) * step;
  }
  warlord.y = hoverHeight(state, warlord);
}

function stepShield(state: MissionState, warlord: WarlordState, dt: number, events: GameEvent[]) {
  if (warlord.shieldDown > 0) {
    warlord.shieldDown = countDown(warlord.shieldDown, dt);
    if (warlord.shieldDown === 0) {
      warlord.disruptorCooldown = state.bossConstants.DISRUPTOR_COOLDOWN;
      events.push({ type: 'ShieldUp' });
    }
  } else {
    warlord.disruptorCooldown = countDown(warlord.disruptorCooldown, dt);
  }
}

/** Q within range: the disruptor, if the three shards make it (spec 18.8). */
function applyDisruptor(state: MissionState, warlord: WarlordState, events: GameEvent[]): void {
  const b = state.bossConstants;
  if (distance(warlord, landerCenter(state)) > b.DISRUPTOR_RANGE) return;
  const shards = state.params.shards ?? 0;
  if (shards < SHARDS_NEEDED) {
    events.push({ type: 'DisruptorIncomplete', shards });
    return;
  }
  if (warlord.shieldDown > 0 || warlord.disruptorCooldown > 0) return;
  warlord.shieldDown = b.SHIELD_DOWN_TIME;
  events.push({ type: 'ShieldDown' });
}

/** The lander's center, and points ahead of and behind it along its sideways motion. */
function volley(state: MissionState, warlord: WarlordState, center: Point): Point[] {
  const b = state.bossConstants;
  const { vx, vz } = state.lander;
  const speed = Math.hypot(vx, vz);
  let ux: number;
  let uz: number;
  if (speed > STILL_SPEED) {
    ux = vx / speed;
    uz = vz / speed;
  } else {
    const tx = center.x - warlord.x;
    const tz = center.z - warlord.z;
    const length = Math.hypot(tx, tz) || 1;
    ux = -tz / length;
    uz = tx / length;
  }
  return Array.from({ length: b.BOSS_VOLLEY }, (_, i) => {
    // 0, then 1 and -1, then 2 and -2...
    const k = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 === 1 ? 1 : -1);
    return {
      x: center.x + ux * b.BOSS_SPREAD * k,
      y: center.y,
      z: center.z + uz * b.BOSS_SPREAD * k,
    };
  });
}

function attack(state: MissionState, warlord: WarlordState, dt: number, events: GameEvent[]) {
  const b = state.bossConstants;
  const center = landerCenter(state);
  const hidden = isInWater(state.params.level, state.lander.y, state.constants);
  warlord.cooldown = countDown(warlord.cooldown, dt);

  if (warlord.charge > 0) {
    warlord.charge = countDown(warlord.charge, dt);
    if (warlord.charge > 0) return;
    const at = warlord.locks ?? [];
    const hit =
      !hidden &&
      state.invulnerable <= 0 &&
      at.some((point) => distance(center, point) < state.combat.ALIEN_SHOT_RADIUS) &&
      clear(state, warlord, center);
    events.push({ type: 'BossFired', hit, at });
    warlord.locks = null;
    warlord.cooldown = warlord.enraged ? b.BOSS_COOLDOWN_ENRAGED : b.BOSS_COOLDOWN;
    if (hit) takeShot(state, events);
    return;
  }

  if (warlord.cooldown <= 0 && !hidden) {
    warlord.charge = b.BOSS_CHARGE;
    warlord.locks = volley(state, warlord, center);
    events.push({ type: 'BossCharging' });
  }
}

/** The Warlord's arrival, movement, shield and volleys, on level 24 in ESCAPE (spec 18.8). */
export function stepWarlord(
  state: MissionState,
  radarPressed: boolean,
  dt: number,
  events: GameEvent[],
): void {
  if (!state.params.level.boss) return;
  if (!state.warlord && state.phase === 'ESCAPE') {
    arrive(state, events);
    return;
  }
  const warlord = state.warlord;
  if (!warlord?.alive) return;
  // It fires from the first step after its descent, never during it.
  const descending = warlord.arriving > 0;
  move(state, warlord, dt);
  stepShield(state, warlord, dt, events);
  if (radarPressed) applyDisruptor(state, warlord, events);
  if (!descending) attack(state, warlord, dt, events);
}

/** Its surface is in range, and the line to its center is clear. */
export function warlordInSight(state: MissionState, center: Point, range: number): boolean {
  const warlord = state.warlord;
  if (!warlord?.alive) return false;
  const reach = distance(warlord, center) - state.bossConstants.BOSS_RADIUS;
  return reach <= range && clear(state, center, warlord);
}

export function warlordDistance(state: MissionState, center: Point): number {
  const warlord = state.warlord;
  return warlord ? distance(warlord, center) - state.bossConstants.BOSS_RADIUS : Infinity;
}

/** The lander's fire on the Warlord: the shield, then the armor (spec 18.8). */
export function hitWarlord(state: MissionState, damage: number, events: GameEvent[]): void {
  const warlord = state.warlord;
  if (!warlord?.alive || warlord.shieldDown <= 0) return;
  if (!state.params.hasLens) {
    warlord.scattering = true;
    return;
  }
  const b = state.bossConstants;
  warlord.hp -= damage;
  if (!warlord.enraged && warlord.hp < b.BOSS_HP / 2) {
    warlord.enraged = true;
    releaseDrones(state);
  }
  if (warlord.hp > TIME_EPSILON) return;
  warlord.alive = false;
  warlord.hp = 0;
  warlord.charge = 0;
  warlord.locks = null;
  state.wormholeKey = {
    x: warlord.x,
    y: lowerOnGround(state, warlord.x, warlord.z, state.constants.CRYSTAL_HEIGHT),
    z: warlord.z,
    collected: false,
  };
  events.push({ type: 'BossDefeated' });
}

/** The key is collected by contact, as a mineral is. */
export function collectKey(state: MissionState, events: GameEvent[]): void {
  const key = state.wormholeKey;
  if (!key || key.collected) return;
  if (distance(key, landerCenter(state)) < state.constants.CONTACT_RADIUS) {
    key.collected = true;
    events.push({ type: 'KeyCollected' });
  }
}

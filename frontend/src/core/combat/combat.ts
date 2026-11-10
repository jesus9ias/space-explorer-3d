import type { AlienSite, LevelConfig } from '../../content/types';
import { TIME_EPSILON, type CombatConstants } from '../constants';
import { isInWater } from '../flight/flight';
import type { GameEvent } from '../mission/events';
import { loseHp } from '../mission/transitions';
import type {
  AlienDrop,
  AlienState,
  InputFrame,
  MineralState,
  MissionState,
  Point,
  RelicState,
} from '../mission/types';
import { groundY, lineIsClear } from '../terrain/terrain';

const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const relicDropId = (level: LevelConfig, relic: string) => `${level.slug}.${relic}`;

/** Where a drone is on its circle, at the height it keeps above the ground. */
function placeDrone(alien: AlienState, level: LevelConfig, c: CombatConstants): void {
  alien.x = alien.homeX + Math.cos(alien.angle) * c.DRONE_ORBIT_RADIUS;
  alien.z = alien.homeZ + Math.sin(alien.angle) * c.DRONE_ORBIT_RADIUS;
  alien.y = groundY(level, [], alien.x, alien.z) + c.DRONE_HEIGHT;
}

function alienFromSite(
  site: AlienSite,
  level: LevelConfig,
  c: CombatConstants,
  owned: readonly string[],
): AlienState {
  let drop: AlienDrop | null = null;
  if (site.drop && 'mineral' in site.drop) drop = { kind: 'mineral', id: site.drop.mineral };
  if (site.drop && 'relic' in site.drop) {
    const id = relicDropId(level, site.drop.relic);
    // An owned relic is not dropped again (spec 18.5).
    if (!owned.includes(id)) drop = { kind: 'relic', id };
  }
  const alien: AlienState = {
    id: site.id,
    kind: site.kind,
    x: site.x,
    y: 0,
    z: site.z,
    homeX: site.x,
    homeZ: site.z,
    angle: 0,
    hp: c.ALIEN_KINDS[site.kind].hp,
    alive: true,
    cooldown: 0,
    charge: 0,
    lock: null,
    drop,
  };
  if (site.kind === 'drone') placeDrone(alien, level, c);
  else if (site.kind === 'interceptor') alien.y = site.y ?? 0;
  else alien.y = groundY(level, [], site.x, site.z) + c.ALIEN_CENTER_HEIGHT;
  return alien;
}

/** The aliens and relics of a level, as a new mission finds them (spec 18.5, 18.6). */
export function createCombat(
  level: LevelConfig,
  c: CombatConstants,
  ownedRelics: readonly string[],
): { aliens: AlienState[]; relics: RelicState[] } {
  const aliens = (level.aliens ?? []).map((site) => alienFromSite(site, level, c, ownedRelics));
  const relics: RelicState[] = [];
  for (const site of level.aliens ?? []) {
    if (!site.drop || !('relic' in site.drop)) continue;
    const id = relicDropId(level, site.drop.relic);
    if (ownedRelics.includes(id)) continue;
    relics.push({
      id,
      relicId: site.drop.relic,
      x: site.x,
      y: groundY(level, [], site.x, site.z),
      z: site.z,
      dropped: false,
      collected: false,
    });
  }
  return { aliens, relics };
}

/** The minerals that a carrier holds. They cannot be collected until it falls. */
export function heldMineralIds(level: LevelConfig): Set<string> {
  return new Set(
    (level.aliens ?? []).flatMap((site) =>
      site.drop && 'mineral' in site.drop ? [site.drop.mineral] : [],
    ),
  );
}

function landerCenter(state: MissionState): Point {
  const { lander } = state;
  return { x: lander.x, y: lander.y + state.constants.LANDER_CENTER_HEIGHT, z: lander.z };
}

function clear(state: MissionState, a: Point, b: Point): boolean {
  const c = state.combat;
  return lineIsClear(state.params.level, state.craters, a, b, c.LOS_STEP, c.LOS_MARGIN);
}

function lowerOnGround(state: MissionState, x: number, z: number, height: number): number {
  return groundY(state.params.level, state.craters, x, z) + height;
}

function dropLoot(state: MissionState, alien: AlienState): void {
  if (!alien.drop) return;
  const { id } = alien.drop;
  if (alien.drop.kind === 'mineral') {
    const mineral = state.minerals.find((candidate) => candidate.id === id);
    if (!mineral) return;
    mineral.x = alien.x;
    mineral.z = alien.z;
    mineral.y = lowerOnGround(state, alien.x, alien.z, state.constants.CRYSTAL_HEIGHT);
    mineral.exposed = true;
    return;
  }
  const relic = state.relics.find((candidate) => candidate.id === id);
  if (!relic) return;
  relic.x = alien.x;
  relic.z = alien.z;
  relic.y = lowerOnGround(state, alien.x, alien.z, state.constants.CRYSTAL_HEIGHT);
  relic.dropped = true;
}

function destroy(state: MissionState, alien: AlienState, events: GameEvent[]): void {
  alien.alive = false;
  alien.hp = 0;
  alien.charge = 0;
  alien.lock = null;
  dropLoot(state, alien);
  events.push({ type: 'AlienDestroyed', id: alien.id, kind: alien.kind, drop: alien.drop });
}

/** Charges, shots and movement of every living alien (spec 18.5). */
function stepAliens(state: MissionState, dt: number, events: GameEvent[]): void {
  const c = state.combat;
  const { level } = state.params;
  const center = landerCenter(state);
  const hidden = isInWater(level, state.lander.y, state.constants);

  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const stats = c.ALIEN_KINDS[alien.kind];
    if (alien.kind === 'drone') {
      alien.angle += c.DRONE_ORBIT_RATE * dt;
      placeDrone(alien, level, c);
    }
    alien.cooldown = countDown(alien.cooldown, dt);

    if (alien.charge > 0) {
      alien.charge = countDown(alien.charge, dt);
      if (alien.charge > 0) continue;
      const lock = alien.lock ?? center;
      const hit =
        !hidden &&
        state.invulnerable <= 0 &&
        distance(center, lock) < c.ALIEN_SHOT_RADIUS &&
        clear(state, alien, center);
      events.push({ type: 'AlienFired', id: alien.id, hit, at: { ...lock } });
      alien.lock = null;
      alien.cooldown = stats.cooldown;
      if (hit) {
        state.invulnerable = state.constants.INVULNERABLE_TIME;
        // The deflector takes the shot instead of the hull (spec 18.7).
        if (state.deflectorCharges > 0) {
          state.deflectorCharges -= 1;
          events.push({ type: 'DeflectorAbsorbed', charges: state.deflectorCharges });
          continue;
        }
        loseHp(state, events, 'alien');
        if (state.phase === 'EXPLODING') return;
      }
      continue;
    }

    const seen =
      alien.cooldown <= 0 &&
      !hidden &&
      distance(alien, center) <= stats.sight &&
      clear(state, alien, center);
    if (seen) {
      alien.charge = stats.charge;
      alien.lock = { ...center };
      events.push({ type: 'AlienCharging', id: alien.id });
    }
  }
}

/** The targeting computer replaces the range (spec 18.7). */
function laserRange(state: MissionState): number {
  return state.params.laserRange ?? state.combat.LASER_RANGE;
}

function isValidTarget(state: MissionState, alien: AlienState, center: Point): boolean {
  return alien.alive && distance(alien, center) <= laserRange(state) && clear(state, center, alien);
}

function chooseTarget(state: MissionState, center: Point): AlienState | null {
  const current = state.aliens.find((alien) => alien.id === state.target);
  if (current && isValidTarget(state, current, center)) return current;
  const range = laserRange(state);
  const candidates = state.aliens
    .filter((alien) => alien.alive && distance(alien, center) <= range)
    .sort((a, b) => distance(a, center) - distance(b, center));
  return candidates.find((alien) => clear(state, center, alien)) ?? null;
}

/** The lander's fire on F. Digging comes first while parked (spec 18.5). */
function stepFire(state: MissionState, input: InputFrame, dt: number, events: GameEvent[]): void {
  const c = state.combat;
  state.firing = false;
  state.noTarget = false;
  if (state.aliens.length === 0) {
    state.target = null;
    return;
  }
  const center = landerCenter(state);
  const underwater = isInWater(state.params.level, state.lander.y, state.constants);
  const target = underwater ? null : chooseTarget(state, center);
  state.target = target?.id ?? null;

  const wants = input.fire === true && !state.lasing;
  if (!wants || state.laser <= 0 || underwater) return;
  if (!target) {
    state.noTarget = true;
    return;
  }
  state.firing = true;
  const spent = Math.min(state.laser, c.LASER_FIRE_DRAIN * dt);
  state.laser = state.laser - spent <= TIME_EPSILON ? 0 : state.laser - spent;
  target.hp -= c.LASER_DPS * (state.params.laserDpsFactor ?? 1) * dt;
  if (target.hp <= TIME_EPSILON) {
    destroy(state, target, events);
    state.target = null;
  }
}

function collectRelics(state: MissionState, events: GameEvent[]): void {
  const c = state.constants;
  const center = landerCenter(state);
  for (const relic of state.relics) {
    if (!relic.dropped || relic.collected) continue;
    if (distance(relic, center) < c.CONTACT_RADIUS) {
      relic.collected = true;
      events.push({ type: 'RelicCollected', id: relic.id, relicId: relic.relicId });
    }
  }
}

/** Combat on the planet: the aliens, the lander's fire, and what falls (spec 18.5). */
export function stepCombat(
  state: MissionState,
  input: InputFrame,
  dt: number,
  events: GameEvent[],
): void {
  if (state.aliens.length === 0) return;
  stepFire(state, input, dt, events);
  stepAliens(state, dt, events);
  collectRelics(state, events);
}

/** Whether a mineral is still held by a living carrier. */
export function isHeld(mineral: MineralState): boolean {
  return mineral.type === 'carried' && !mineral.exposed;
}

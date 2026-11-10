import type { LevelConfig, SiteType, ToolId } from '../src/content/types';
import { SHARDS_NEEDED, WARLORD_TARGET } from '../src/core/combat/warlord';
import { CONSTANTS, type GameConstants } from '../src/core/constants';
import { isInWater } from '../src/core/flight/flight';
import { createMission, step } from '../src/core/mission/mission';
import type { InputFrame, ItemState, MissionState } from '../src/core/mission/types';
import { groundY } from '../src/core/terrain/terrain';
import { effectiveRadarRadius } from '../src/core/weather/weather';
import { applyLoadout } from '../src/meta/loadout';

const DT = 1 / 60;
const MAX_STEPS = 60 * 60 * 20;
const STEER_DEADBAND = 1;
const FINE_STEER_DISTANCE = 5;
const FINE_STEER_DEADBAND = 0.25;
/** Seconds of an alien's charge left when a parked pilot hops out of its aim. */
const HOP_BEFORE_SHOT = 0.6;
/** Metres beyond a strike's radius that the pilot keeps from a warning point. */
const STRIKE_MARGIN = 4;
/** Margin inside the radar radius, so a pulse is never wasted at the edge. */
const RADAR_MARGIN = 5;
/** Metres from the Warlord's center where the pilot holds to fire: inside the laser's reach. */
const WARLORD_HOLD = 30;
/** Metres the pilot keeps above the ground while it fights. */
const FIGHT_CLEARANCE = 8;
/** Metres the pilot moves up or down out of a locked shot, beyond its radius. */
const DODGE_HEIGHT = 5;
/** Metres around a locked point that the pilot treats as aimed at it. */
const VOLLEY_MARGIN = 1;
/** Metres inside the disruptor's range where the pilot presses Q. */
const DISRUPTOR_MARGIN = 5;
const HOVER_GAIN = 0.6;
const HOVER_MAX_CLIMB = 6;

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
  /** Relic drops in storage. They reach the mission as the game's do (spec 18.8). */
  relics?: string[];
  /**
   * Go for the level's relic: destroy its alien and collect it (spec 18.10). First, before the
   * minerals, or on the route, as the nearest site when it is.
   */
  relicHunt?: RelicHunt;
}

export interface PilotResult {
  state: MissionState;
  log: string[];
  seconds: number;
  fuelLeftPercent: number;
  lowestBatteryPercent: number;
  /** Seconds spent firing at aliens, the Warlord left out. */
  fireSeconds: number;
  /** Laser charge spent until the Warlord fell, or in the whole mission if it did not. */
  laserToWarlord: number;
  warlordDefeated: boolean;
}

export type RelicHunt = 'first' | 'on-route';

/** Where the pilot is going: a site, or a point of the fight. */
interface Waypoint {
  x: number;
  z: number;
  type: SiteType;
  exposed: boolean;
  detected?: boolean;
}

function altitude(state: MissionState): number {
  const { x, y, z } = state.lander;
  return y - groundY(state.params.level, state.craters, x, z);
}

function brake(state: MissionState): InputFrame {
  // With a faulty engine the thrust is halved, so the braking starts earlier (spec 18.4).
  const faulty = state.weather.faultTime > 0;
  const floor = faulty ? 3 : 5;
  const slope = faulty ? 0.12 : 0.25;
  return {
    ...IDLE,
    thrust: state.lander.vy < -Math.max(floor, altitude(state) * slope),
    fire: true,
  };
}

/** A warning point whose strike would reach the lander where it is now. */
function strikeThreat(state: MissionState): { x: number; z: number } | null {
  const { lander, weather, combat } = state;
  const danger = combat.LIGHTNING_RADIUS + STRIKE_MARGIN;
  for (const warning of [weather.lightning?.warning, weather.meteors?.warning]) {
    if (warning && Math.hypot(warning.x - lander.x, warning.z - lander.z) < danger) {
      return warning;
    }
  }
  return null;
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

function fly(state: MissionState, target: Waypoint): InputFrame {
  const c = state.constants;
  const { lander } = state;
  const dx = target.x - lander.x;
  const dz = target.z - lander.z;
  const distance = Math.hypot(dx, dz);
  const radarPressed =
    'detected' in target &&
    target.type === 'buried' &&
    !target.detected &&
    distance < effectiveRadarRadius(state) - RADAR_MARGIN;
  const threat = strikeThreat(state);

  if (lander.parked) {
    // Fight first: a hop dodges a shot or a marked strike, then fire, then dig.
    if (aboutToBeHit(state) || threat) return { ...IDLE, thrust: true, thrustPressed: true };
    // It waits out an engine fault on the ground (spec 18.10).
    if (state.weather.faultTime > 0) return { ...IDLE, fire: true };
    if (state.target !== null) return { ...IDLE, fire: true };
    const onSite = target.type === 'buried' && distance < 1.5 && !target.exposed;
    if (onSite) return { ...IDLE, laser: true };
    return { ...IDLE, thrust: true, thrustPressed: true, radarPressed };
  }

  if (threat) {
    // Flies straight away from the marked point until it is out of the strike's reach.
    const awayX = lander.x - threat.x || 1;
    const awayZ = lander.z - threat.z;
    const climb = state.lander.vy < 2;
    return { ...IDLE, ...steer(state, awayX * 20, awayZ * 20), thrust: climb, fire: true };
  }

  const height = altitude(state);
  let thrust: boolean;
  if (isInWater(state.params.level, lander.y, c)) thrust = false;
  else if (distance > 5) thrust = lander.vy < (12 - height) * 0.5;
  else thrust = lander.vy < -Math.max(4, height * 0.4);

  return { ...IDLE, ...steer(state, dx, dz), thrust, radarPressed, fire: true };
}

/** The relic's alien first when hunting, then its relic: both are optional (spec 18.6). */
function relicWaypoint(state: MissionState): Waypoint | undefined {
  const holder = state.aliens.find((alien) => alien.alive && alien.drop?.kind === 'relic');
  if (holder) return { x: holder.homeX, z: holder.homeZ, type: 'surface', exposed: true };
  const relic = state.relics.find((each) => each.dropped && !each.collected);
  return relic && { x: relic.x, z: relic.z, type: 'surface', exposed: true };
}

/** Nearest to the landing point first, as a fixed route. */
function nextTarget(
  state: MissionState,
  wantsItem: (item: ItemState) => boolean,
  relicHunt: RelicHunt | undefined,
): Waypoint | undefined {
  const relic = relicHunt ? relicWaypoint(state) : undefined;
  if (relic && relicHunt === 'first') return relic;
  const sites: Waypoint[] = [...state.minerals, ...state.items.filter(wantsItem)].filter(
    (site) => !site.collected,
  );
  // On the same fixed route as the sites, so that the hunt costs a detour and not a second trip.
  return [...sites, ...(relic ? [relic] : [])].sort(
    (a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z),
  )[0];
}

/** The height of a shot locked on the lander, by the Warlord or an alien, if one is charging. */
function lockedHeight(state: MissionState): number | null {
  const { lander } = state;
  const centerY = lander.y + state.constants.LANDER_CENTER_HEIGHT;
  const reach = state.combat.ALIEN_SHOT_RADIUS + VOLLEY_MARGIN;
  const near = (lock: { x: number; y: number; z: number }) =>
    Math.hypot(lock.x - lander.x, lock.y - centerY, lock.z - lander.z) < reach + DODGE_HEIGHT;
  const warlord = state.warlord;
  const locks = [
    ...(warlord && warlord.charge > 0 ? (warlord.locks ?? []) : []),
    ...state.aliens.flatMap((alien) =>
      alien.alive && alien.charge > 0 && alien.lock ? [alien.lock] : [],
    ),
  ].filter(near);
  return locks.length > 0 ? locks[0]!.y : null;
}

/** Fire only at what the beam can harm: an alien, or the Warlord through a window. */
function fireWorthIt(state: MissionState): boolean {
  if (state.target === WARLORD_TARGET) return (state.warlord?.shieldDown ?? 0) > 0;
  return state.target !== null;
}

/**
 * The fight of spec 18.10: hold beside the Warlord at its height, lower its shield with the
 * disruptor, fire through each window, and drop out of each volley.
 */
function fightWarlord(state: MissionState): InputFrame {
  const warlord = state.warlord!;
  const b = state.bossConstants;
  const { lander } = state;
  const threat = strikeThreat(state);
  // An engine fault cannot hold the lander up: it waits on the ground (spec 18.10).
  if (state.weather.faultTime > 0) {
    if (lander.parked) return { ...IDLE, fire: fireWorthIt(state) };
    return { ...brake(state), fire: fireWorthIt(state) };
  }
  if (lander.parked && !threat && aboutToBeHit(state)) {
    return { ...IDLE, thrust: true, thrustPressed: true };
  }

  const awayX = lander.x - warlord.x;
  const awayZ = lander.z - warlord.z;
  const away = Math.hypot(awayX, awayZ) || 1;
  let goalX = warlord.x + (awayX / away) * WARLORD_HOLD;
  let goalZ = warlord.z + (awayZ / away) * WARLORD_HOLD;
  if (threat) {
    goalX = lander.x + (lander.x - threat.x || 1) * 20;
    goalZ = lander.z + (lander.z - threat.z) * 20;
  }
  const floor = groundY(state.params.level, state.craters, lander.x, lander.z);
  const centerHeight = state.constants.LANDER_CENTER_HEIGHT;
  let goalY = Math.max(warlord.y - centerHeight, floor + FIGHT_CLEARANCE);
  // Out of a locked shot's height: down when there is room, else up.
  const locked = lockedHeight(state);
  if (locked !== null) {
    const below = locked - centerHeight - DODGE_HEIGHT * 2;
    goalY = below > floor + FIGHT_CLEARANCE ? below : locked - centerHeight + DODGE_HEIGHT * 2;
  }
  const climb = Math.max(
    -HOVER_MAX_CLIMB,
    Math.min(HOVER_MAX_CLIMB, (goalY - lander.y) * HOVER_GAIN),
  );
  const thrust = lander.vy < climb;

  const center = { x: lander.x, y: lander.y + centerHeight, z: lander.z };
  const reach = Math.hypot(warlord.x - center.x, warlord.y - center.y, warlord.z - center.z);
  const radarPressed =
    warlord.arriving <= 0 &&
    warlord.shieldDown <= 0 &&
    warlord.disruptorCooldown <= 0 &&
    reach < b.DISRUPTOR_RANGE - DISRUPTOR_MARGIN;
  return {
    ...IDLE,
    ...steer(state, goalX - lander.x, goalZ - lander.z),
    thrust,
    thrustPressed: lander.parked,
    radarPressed,
    fire: fireWorthIt(state),
  };
}

/** With the disruptor and the lens, the pilot fights for the key (spec 18.10). */
const canDefeat = (state: MissionState) =>
  (state.params.shards ?? 0) >= SHARDS_NEEDED && state.params.hasLens === true;

function decide(
  state: MissionState,
  wantsItem: (item: ItemState) => boolean,
  relicHunt: RelicHunt | undefined,
): InputFrame {
  switch (state.phase) {
    case 'DESCENT':
      return brake(state);
    case 'SURFACE':
    case 'ESCAPE': {
      const target = nextTarget(state, wantsItem, relicHunt);
      if (target) return fly(state, target);
      if (state.warlord?.alive && canDefeat(state)) return fightWarlord(state);
      const key = state.wormholeKey;
      if (key && !key.collected) {
        return fly(state, { x: key.x, z: key.z, type: 'surface', exposed: true });
      }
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
  const relics = options.relics ?? [];
  const params = applyLoadout(level, [], options.unlockedTools ?? [], constants, relics);
  let state = createMission(params, {
    orbitSeed: options.orbitSeed,
    collectedItems: [],
    orbitGod: true,
    constants,
    ownedRelics: relics,
  });
  const log: string[] = [];
  let lowestBattery = state.battery;
  let fireSeconds = 0;
  let laserToWarlord: number | null = null;
  // With power cells, the mission starts with more than the level's own laser.
  const startLaser = state.laser;

  for (let i = 0; i < MAX_STEPS; i++) {
    const result = step(state, decide(state, wantsItem, options.relicHunt), DT);
    state = result.state;
    lowestBattery = Math.min(lowestBattery, state.battery);
    if (state.firing && state.target !== WARLORD_TARGET) fireSeconds += DT;
    if (laserToWarlord === null && result.events.some((event) => event.type === 'BossDefeated')) {
      laserToWarlord = startLaser - state.laser;
    }
    for (const event of result.events) {
      // What hit the lander, to tune a fight.
      if (event.type === 'AlienFired' && event.hit)
        log.push(`hit by ${event.id} t=${state.time.toFixed(0)}`);
      if (event.type === 'BossFired' && event.hit)
        log.push(`hit by the Warlord t=${state.time.toFixed(0)}`);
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
    fireSeconds,
    laserToWarlord: laserToWarlord ?? startLaser - state.laser,
    warlordDefeated: state.warlord?.alive === false,
  };
}

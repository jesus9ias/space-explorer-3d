import { createCombat, heldMineralIds, stepCombat } from '../combat/combat';
import { BOSS, COMBAT, CONSTANTS, ORBIT_VARIETY, TIME_EPSILON } from '../constants';
import { stepFlight } from '../flight/flight';
import { spawnAsteroid, stepOrbit, waitingFighter, waitingPirate } from '../orbit/orbit';
import { groundY } from '../terrain/terrain';
import { stepTools } from '../tools/tools';
import { createWeather, stepWeather } from '../weather/weather';
import { stepEscape } from './escape';
import type { GameEvent } from './events';
import type { MissionOptions, MissionParams } from './params';
import { setPhase } from './transitions';
import type { InputFrame, ItemState, MineralState, MissionState } from './types';

const IDLE_INPUT: InputFrame = {
  moveX: 0,
  moveY: 0,
  thrust: false,
  thrustPressed: false,
  boost: false,
  laser: false,
  radarPressed: false,
};

function siteHeight(
  params: MissionParams,
  type: MineralState['type'],
  x: number,
  z: number,
  c: typeof CONSTANTS,
): number {
  const ground = groundY(params.level, [], x, z);
  return type === 'buried' ? ground - c.BURIED_DEPTH : ground + c.CRYSTAL_HEIGHT;
}

export function createMission(params: MissionParams, options: MissionOptions): MissionState {
  const constants = options.constants ?? CONSTANTS;
  const combat = options.combat ?? COMBAT;
  const variety = options.variety ?? ORBIT_VARIETY;
  const { level } = params;
  const held = heldMineralIds(level);
  const rng = { state: options.orbitSeed };

  const asteroids = Array.from({ length: level.orbit.asteroids }, () =>
    spawnAsteroid(rng, constants, 0, 0, true, level.orbit.asteroidMix, variety.ASTEROID_KINDS),
  );
  const pirates = Array.from({ length: level.orbit.pirates }, () => waitingPirate(rng, constants));
  // After the pirates, so that a level without fighters draws what it always drew.
  const fighters = Array.from({ length: level.orbit.fighters ?? 0 }, () =>
    waitingFighter(rng, constants),
  );

  const minerals: MineralState[] = level.minerals.map((site) => ({
    id: site.id,
    type: site.type,
    mineralKind: site.mineralKind,
    x: site.x,
    y: siteHeight(params, site.type, site.x, site.z, constants),
    z: site.z,
    // A carrier holds its mineral until it falls (spec 18.5).
    exposed: site.type !== 'buried' && !held.has(site.id),
    collected: false,
    detected: params.allMineralsDetected,
    beaconTime: 0,
  }));

  const items: ItemState[] = level.items
    .filter((site) => !options.collectedItems.includes(site.id))
    .map((site) => ({
      id: site.id,
      type: site.type,
      moduleId: site.moduleId,
      requires: site.requires,
      x: site.x,
      y: siteHeight(params, site.type, site.x, site.z, constants),
      z: site.z,
      exposed: site.type !== 'buried',
      collected: false,
      beaconTime: 0,
    }));

  return {
    phase: 'DEPARTURE',
    params,
    constants,
    combat,
    bossConstants: options.boss ?? BOSS,
    variety,
    orbitGod: options.orbitGod ?? false,
    rng,
    time: 0,
    phaseTime: 0,
    lander: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, parked: false },
    hp: params.hp,
    shieldCharges: params.shieldCharges,
    deflectorCharges: params.deflectorCharges ?? 0,
    invulnerable: 0,
    fuel: params.fuel,
    battery: params.battery,
    // Power cells charge the laser for the last fight (spec 18.6).
    laser: params.laser + (params.powerCells ?? 0) * combat.POWER_CELL_LASER,
    orbit: {
      distance: 0,
      goal: constants.FORWARD_SPEED * level.orbit.duration,
      asteroids,
      pirates,
      fighters,
      bolts: [],
    },
    minerals,
    items,
    craters: [],
    wind: { x: 0, z: 0 },
    propulsion: null,
    lasing: false,
    boosting: false,
    moveHeld: false,
    radarCooldown: 0,
    lastPulse: null,
    strandedTime: 0,
    escapeArmed: false,
    escapeWarnCooldown: 0,
    failure: null,
    weather: createWeather(level),
    ...createCombat(level, combat, options.ownedRelics ?? []),
    target: null,
    firing: false,
    noTarget: false,
    warlord: null,
    wormholeKey: null,
  };
}

/** A copy whose changing parts can be written to, so that step stays pure from outside. */
function copyForStep(state: MissionState): MissionState {
  return {
    ...state,
    rng: { ...state.rng },
    lander: { ...state.lander },
    orbit: { ...state.orbit },
    wind: { ...state.wind },
    weather: {
      ...state.weather,
      rng: { ...state.weather.rng },
      lightning: state.weather.lightning && { ...state.weather.lightning },
      meteors: state.weather.meteors && { ...state.weather.meteors },
      gust: state.weather.gust && { ...state.weather.gust },
    },
    minerals: state.minerals.map((mineral) => ({ ...mineral })),
    items: state.items.map((item) => ({ ...item })),
    aliens: state.aliens.map((alien) => ({ ...alien })),
    relics: state.relics.map((relic) => ({ ...relic })),
    warlord: state.warlord && { ...state.warlord },
    wormholeKey: state.wormholeKey && { ...state.wormholeKey },
  };
}

function isOver(state: MissionState): boolean {
  return state.phase === 'COMPLETE' || state.phase === 'FAILED' || state.phase === 'ABORTED';
}

export function step(
  state: MissionState,
  input: InputFrame,
  dt: number,
): { state: MissionState; events: GameEvent[] } {
  if (isOver(state)) return { state, events: [] };

  const next = copyForStep(state);
  const events: GameEvent[] = [];
  const c = next.constants;
  // The launch does not count, because a restart's launch is shorter (spec 7.7).
  if (next.phase !== 'DEPARTURE') next.time += dt;
  next.phaseTime += dt;
  next.invulnerable = Math.max(0, next.invulnerable - dt);

  switch (next.phase) {
    case 'DEPARTURE':
      if (next.phaseTime + TIME_EPSILON >= c.DEPARTURE_TIME) setPhase(next, events, 'ORBIT');
      break;
    case 'ORBIT':
      stepOrbit(next, input, dt, events);
      break;
    case 'ENTRY':
      stepFlight(next, IDLE_INPUT, dt, events);
      if (next.phaseTime + TIME_EPSILON >= c.ENTRY_TIME) setPhase(next, events, 'DESCENT');
      break;
    case 'DESCENT':
    case 'SURFACE':
    case 'ESCAPE':
      stepFlight(next, input, dt, events);
      if (next.phase === 'DESCENT' || next.phase === 'SURFACE' || next.phase === 'ESCAPE') {
        stepTools(next, input, dt, events);
        stepCombat(next, input, dt, events);
        // A shot or a strike can destroy the lander in this step.
        if ((next.phase as string) !== 'EXPLODING') stepWeather(next, dt, events);
        if ((next.phase as string) !== 'EXPLODING') stepEscape(next, dt, events);
      }
      break;
    case 'EXPLODING':
      if (next.phaseTime + TIME_EPSILON >= c.EXPLOSION_TIME) {
        events.push({ type: 'MissionFailed', cause: next.failure ?? 'crash' });
        setPhase(next, events, 'FAILED');
      }
      break;
    default:
      break;
  }

  return { state: next, events };
}

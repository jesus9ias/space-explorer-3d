import type { SiteType } from '../../content/types';
import { RADAR_STRONG_SIGNAL, TIME_EPSILON } from '../constants';
import type { GameEvent, ModuleSignal, RadarResult } from '../mission/events';
import { setPhase } from '../mission/transitions';
import type { InputFrame, ItemState, MineralState, MissionState } from '../mission/types';
import { digCrater, groundY } from '../terrain/terrain';
import { effectiveRadarRadius, radarRounding } from '../weather/weather';

export type CompassReading =
  | {
      kind: 'mineral';
      id: string;
      siteType: SiteType;
      dx: number;
      dz: number;
      distance: number;
      /** A carrier still holds it (spec 18.5). */
      held?: boolean;
    }
  | { kind: 'use-radar' }
  | { kind: 'escape'; metresLeft: number }
  | null;

export type ItemSignal =
  | { kind: 'none' }
  | { kind: 'recovered' }
  | { kind: 'clear' }
  | {
      kind: 'unknown';
      reading: 'weak' | 'strong' | null;
      direction: { x: number; z: number } | null;
    }
  | {
      kind: 'located';
      id: string;
      siteType: SiteType;
      dx: number;
      dz: number;
      distance: number;
      reachable: boolean;
    };

export function roundDistance(distance: number, step: number): number {
  return Math.round(distance / step) * step;
}

const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

function horizontalDistance(state: MissionState, site: { x: number; z: number }): number {
  return Math.hypot(site.x - state.lander.x, site.z - state.lander.z);
}

function directionTo(state: MissionState, site: { x: number; z: number }, distance: number) {
  return { x: (site.x - state.lander.x) / distance, z: (site.z - state.lander.z) / distance };
}

/** Marks the items in range, and reads the nearest one still out of reach (spec 7.3). */
function readModules(state: MissionState): ModuleSignal | undefined {
  const { radarShowsDirection } = state.params;
  const radarRadius = effectiveRadarRadius(state);
  const remaining = state.items
    .filter((item) => !item.collected)
    .map((item) => ({ item, distance: horizontalDistance(state, item) }));
  const inRange = remaining.filter(({ distance }) => distance < radarRadius);
  for (const { item } of inRange) {
    item.detected = true;
    item.beaconTime = state.constants.BEACON_TIME;
  }
  if (inRange.length > 0) return { reading: 'located' };

  const nearest = remaining
    .filter(({ item }) => !item.detected)
    .sort((a, b) => a.distance - b.distance)[0];
  if (!nearest) return remaining.length > 0 ? { reading: 'located' } : undefined;
  return {
    reading: nearest.distance < RADAR_STRONG_SIGNAL ? 'strong' : 'weak',
    ...(radarShowsDirection && { direction: directionTo(state, nearest.item, nearest.distance) }),
  };
}

function readMinerals(state: MissionState): RadarResult {
  const c = state.constants;
  const { radarShowsDirection } = state.params;
  // An ion storm shrinks the radius and coarsens the rounding (spec 18.4).
  const radarRadius = effectiveRadarRadius(state);
  const hidden = state.minerals
    .filter((mineral) => mineral.type === 'buried' && !mineral.exposed && !mineral.collected)
    .map((mineral) => ({ mineral, distance: horizontalDistance(state, mineral) }))
    .sort((a, b) => a.distance - b.distance);
  const inRange = hidden.filter(({ distance }) => distance < radarRadius);

  if (inRange.length > 0) {
    for (const { mineral } of inRange) {
      mineral.detected = true;
      mineral.beaconTime = c.BEACON_TIME;
    }
    return { result: 'found', count: inRange.length };
  }

  const nearest = hidden[0];
  if (!nearest) return { result: 'no-signal' };
  return {
    result: 'distance',
    distance: roundDistance(nearest.distance, radarRounding(state)),
    ...(radarShowsDirection && {
      direction: directionTo(state, nearest.mineral, nearest.distance),
    }),
  };
}

function pulseRadar(state: MissionState, events: GameEvent[]): void {
  state.radarCooldown = state.constants.RADAR_COOLDOWN;
  const signal = readModules(state);
  const reading = { ...readMinerals(state), ...(signal && { signal }) };
  state.lastPulse = reading;
  events.push({ type: 'RadarPulse', ...reading });
}

function fireLaser(state: MissionState, input: InputFrame, dt: number): void {
  const c = state.constants;
  const { lander } = state;
  state.lasing = input.laser && lander.parked && state.laser > 0;
  if (!state.lasing) return;

  const spent = Math.min(state.laser, dt);
  state.laser = countDown(state.laser, dt);
  state.craters = digCrater(
    state.craters,
    lander.x,
    lander.z,
    c.DIG_RATE * spent,
    c.CRATER_RADIUS,
    c.CRATER_MERGE_DISTANCE,
  );
  lander.y = groundY(state.params.level, state.craters, lander.x, lander.z);
}

function updateExposure(state: MissionState, events: GameEvent[]): void {
  if (state.craters.length === 0) return;
  const c = state.constants;
  const { level } = state.params;
  const isUncovered = (site: MineralState | ItemState) =>
    groundY(level, state.craters, site.x, site.z) <= site.y + c.EXPOSE_MARGIN;

  for (const mineral of state.minerals) {
    // A carried mineral is uncovered by its carrier's fall, not by digging.
    if (mineral.type !== 'carried' && !mineral.exposed && isUncovered(mineral)) {
      mineral.exposed = true;
      events.push({ type: 'MineralExposed', id: mineral.id });
    }
  }
  for (const item of state.items) {
    if (!item.exposed && isUncovered(item)) {
      item.exposed = true;
      events.push({ type: 'ItemExposed', id: item.id });
    }
  }
}

function collectByContact(state: MissionState, events: GameEvent[]): void {
  const c = state.constants;
  const { lander } = state;
  const centerY = lander.y + c.LANDER_CENTER_HEIGHT;
  const touches = (site: MineralState | ItemState) =>
    site.exposed &&
    !site.collected &&
    Math.hypot(site.x - lander.x, site.y - centerY, site.z - lander.z) < c.CONTACT_RADIUS;

  for (const mineral of state.minerals) {
    if (touches(mineral)) {
      mineral.collected = true;
      events.push({ type: 'MineralCollected', id: mineral.id, siteType: mineral.type });
    }
  }
  for (const item of state.items) {
    if (touches(item)) {
      item.collected = true;
      events.push({ type: 'ItemCollected', id: item.id, moduleId: item.moduleId });
    }
  }
}

/** Radar, laser, exposure and collection (spec 5.4). */
export function stepTools(
  state: MissionState,
  input: InputFrame,
  dt: number,
  events: GameEvent[],
): void {
  state.radarCooldown = countDown(state.radarCooldown, dt);
  for (const mineral of state.minerals) mineral.beaconTime = countDown(mineral.beaconTime, dt);
  for (const item of state.items) item.beaconTime = countDown(item.beaconTime, dt);

  if (input.radarPressed && state.radarCooldown <= 0) pulseRadar(state, events);
  fireLaser(state, input, dt);
  updateExposure(state, events);
  collectByContact(state, events);

  const allCollected = state.minerals.every((mineral) => mineral.collected);
  if (allCollected && (state.phase === 'DESCENT' || state.phase === 'SURFACE')) {
    setPhase(state, events, 'ESCAPE');
    if (state.items.some((item) => !item.collected)) events.push({ type: 'SignalLeftBehind' });
  }
}

const isLocated = (item: ItemState) =>
  item.detected === true || (item.type === 'buried' && item.exposed);

/** Whether the mission has the tools an item needs. */
export const canReach = (state: MissionState, item: ItemState) =>
  item.requires.every((tool) => state.params.tools.includes(tool));

/** Whether an item on the planet is still not located. */
export const hasUnknownItem = (state: MissionState) =>
  state.items.some((item) => !item.collected && !isLocated(item));

/** A located buried item under the lander, still covered. */
export function itemToDigHere(state: MissionState): ItemState | undefined {
  return state.items.find(
    (item) =>
      isLocated(item) &&
      item.type === 'buried' &&
      !item.exposed &&
      !item.collected &&
      horizontalDistance(state, item) < state.constants.CRATER_RADIUS,
  );
}

/** What the planet's modules look like to the player (spec 7.3). */
export function itemSignal(state: MissionState): ItemSignal {
  if (state.items.length === 0) {
    return state.params.level.items.length > 0 ? { kind: 'recovered' } : { kind: 'none' };
  }
  const remaining = state.items.filter((item) => !item.collected);
  if (remaining.length === 0) return { kind: 'clear' };

  const nearest = remaining
    .filter(isLocated)
    .map((item) => ({ item, distance: horizontalDistance(state, item) }))
    .sort((a, b) => a.distance - b.distance)[0];
  if (!nearest) {
    const signal = state.lastPulse?.signal;
    const reading = signal?.reading;
    if (reading === 'weak' || reading === 'strong') {
      return { kind: 'unknown', reading, direction: signal?.direction ?? null };
    }
    return { kind: 'unknown', reading: null, direction: null };
  }

  const { item, distance } = nearest;
  return {
    kind: 'located',
    id: item.id,
    siteType: item.type,
    dx: item.x - state.lander.x,
    dz: item.z - state.lander.z,
    distance,
    reachable: canReach(state, item),
  };
}

/** The last distance the radar gave to a mineral still hidden (spec 5.4). */
export function mineralEcho(
  state: MissionState,
): { distance: number; direction: { x: number; z: number } | null } | null {
  const pulse = state.lastPulse;
  if (pulse?.result !== 'distance') return null;
  const hidden = state.minerals.some(
    (mineral) => mineral.type === 'buried' && !mineral.exposed && !mineral.collected,
  );
  return hidden ? { distance: pulse.distance, direction: pulse.direction ?? null } : null;
}

/** What the compass shows. Items never appear on it (spec 7.3). */
export function compass(state: MissionState): CompassReading {
  if (state.phase === 'ESCAPE') {
    return {
      kind: 'escape',
      metresLeft: Math.ceil(state.constants.START_ALTITUDE - state.lander.y),
    };
  }
  const remaining = state.minerals.filter((mineral) => !mineral.collected);
  if (remaining.length === 0) return null;

  const isKnown = (mineral: MineralState) =>
    mineral.type !== 'buried' || mineral.detected || mineral.exposed;
  const nearest = remaining
    .filter(isKnown)
    .map((mineral) => ({ mineral, distance: horizontalDistance(state, mineral) }))
    .sort((a, b) => a.distance - b.distance)[0];
  if (!nearest) return { kind: 'use-radar' };

  const { mineral, distance } = nearest;
  return {
    kind: 'mineral',
    id: mineral.id,
    siteType: mineral.type,
    dx: mineral.x - state.lander.x,
    dz: mineral.z - state.lander.z,
    distance,
    ...(mineral.type === 'carried' && !mineral.exposed && { held: true }),
  };
}

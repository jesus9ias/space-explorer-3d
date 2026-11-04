import type { SiteType } from '../../content/types';
import { TIME_EPSILON } from '../constants';
import type { GameEvent } from '../mission/events';
import { setPhase } from '../mission/transitions';
import type { InputFrame, ItemState, MineralState, MissionState } from '../mission/types';
import { digCrater, groundY } from '../terrain/terrain';

export type CompassReading =
  | { kind: 'mineral'; id: string; siteType: SiteType; dx: number; dz: number; distance: number }
  | { kind: 'use-radar' }
  | { kind: 'escape'; metresLeft: number }
  | null;

export function roundDistance(distance: number, step: number): number {
  return Math.round(distance / step) * step;
}

const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

function horizontalDistance(state: MissionState, site: { x: number; z: number }): number {
  return Math.hypot(site.x - state.lander.x, site.z - state.lander.z);
}

function pulseRadar(state: MissionState, events: GameEvent[]): void {
  const c = state.constants;
  const { radarRadius, radarShowsDirection } = state.params;
  state.radarCooldown = c.RADAR_COOLDOWN;

  for (const item of state.items) {
    if (!item.collected && horizontalDistance(state, item) < radarRadius) {
      item.beaconTime = c.BEACON_TIME;
    }
  }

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
    events.push({ type: 'RadarPulse', result: 'found', count: inRange.length });
    return;
  }

  const nearest = hidden[0];
  if (!nearest) {
    events.push({ type: 'RadarPulse', result: 'no-signal' });
    return;
  }
  const direction = radarShowsDirection
    ? {
        x: (nearest.mineral.x - state.lander.x) / nearest.distance,
        z: (nearest.mineral.z - state.lander.z) / nearest.distance,
      }
    : undefined;
  events.push({
    type: 'RadarPulse',
    result: 'distance',
    distance: roundDistance(nearest.distance, c.RADAR_ROUNDING),
    ...(direction && { direction }),
  });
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
    if (!mineral.exposed && isUncovered(mineral)) {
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
  }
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
  };
}

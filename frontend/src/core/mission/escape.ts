import type { ModuleId } from '../../content/types';
import { TIME_EPSILON } from '../constants';
import type { GameEvent } from './events';
import { setPhase } from './transitions';
import type { MissionState } from './types';

/** The optional items collected so far: unconfirmed until the mission completes (spec 7.4). */
export function itemsInCargo(state: MissionState): { id: string; moduleId: ModuleId }[] {
  return state.items
    .filter((item) => item.collected)
    .map((item) => ({ id: item.id, moduleId: item.moduleId }));
}

/** Relics collected so far, unconfirmed like items (spec 18.6). */
export function relicsInCargo(state: MissionState): string[] {
  return state.relics.filter((relic) => relic.collected).map((relic) => relic.id);
}

export function aliensDestroyed(state: MissionState): number {
  return state.aliens.filter((alien) => !alien.alive).length;
}

/** The wormhole key, unconfirmed like the rest of the cargo (spec 18.8). */
export function keyInCargo(state: MissionState): boolean {
  return state.wormholeKey?.collected === true;
}

/** What a mission on Region II commits: relics, aliens, and the key on the boss's level. */
export function frontierCargo(state: MissionState): {
  relics: string[];
  aliensDestroyed: number;
  wormholeKey?: boolean;
} {
  return {
    relics: relicsInCargo(state),
    aliensDestroyed: aliensDestroyed(state),
    ...(state.params.level.boss && { wormholeKey: keyInCargo(state) }),
  };
}

export function missionResult(state: MissionState): { collected: number; required: number } {
  return {
    collected: state.minerals.filter((mineral) => mineral.collected).length,
    required: state.minerals.length,
  };
}

function endAtEscapeAltitude(state: MissionState, events: GameEvent[]): void {
  state.propulsion = null;
  state.lasing = false;
  const { collected, required } = missionResult(state);
  if (collected === required) {
    events.push({ type: 'MissionCompleted' });
    setPhase(state, events, 'COMPLETE');
  } else {
    events.push({ type: 'MissionAborted', collected, required });
    setPhase(state, events, 'ABORTED');
  }
}

/** Arms the check after a real descent, warns about an early escape and ends the mission (spec 5.5). */
export function stepEscape(state: MissionState, dt: number, events: GameEvent[]): void {
  const c = state.constants;
  const { y, vy } = state.lander;
  state.escapeWarnCooldown = Math.max(0, state.escapeWarnCooldown - dt);

  if (y < c.START_ALTITUDE - c.ESCAPE_ARM_MARGIN) state.escapeArmed = true;
  if (!state.escapeArmed) return;

  if (y >= c.START_ALTITUDE) {
    endAtEscapeAltitude(state, events);
    return;
  }

  const { collected, required } = missionResult(state);
  const isClose = y > c.START_ALTITUDE - c.ESCAPE_WARN_MARGIN;
  if (collected < required && vy > 0 && isClose && state.escapeWarnCooldown <= TIME_EPSILON) {
    state.escapeWarnCooldown = c.ESCAPE_WARN_INTERVAL;
    events.push({ type: 'EscapeWarning', metresLeft: Math.ceil(c.START_ALTITUDE - y) });
  }
}

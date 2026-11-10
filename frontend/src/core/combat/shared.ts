import type { LevelConfig } from '../../content/types';
import { TIME_EPSILON, type CombatConstants } from '../constants';
import type { GameEvent } from '../mission/events';
import { loseHp } from '../mission/transitions';
import type { AlienState, MissionState, Point } from '../mission/types';
import { groundY, lineIsClear } from '../terrain/terrain';

/** What the aliens and the Warlord both use (spec 18.5, 18.8). */

export const countDown = (time: number, dt: number) => (time - dt <= TIME_EPSILON ? 0 : time - dt);

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Where a drone is on its circle, at the height it keeps above the ground. */
export function placeDrone(alien: AlienState, level: LevelConfig, c: CombatConstants): void {
  alien.x = alien.homeX + Math.cos(alien.angle) * c.DRONE_ORBIT_RADIUS;
  alien.z = alien.homeZ + Math.sin(alien.angle) * c.DRONE_ORBIT_RADIUS;
  alien.y = groundY(level, [], alien.x, alien.z) + c.DRONE_HEIGHT;
}

export function landerCenter(state: MissionState): Point {
  const { lander } = state;
  return { x: lander.x, y: lander.y + state.constants.LANDER_CENTER_HEIGHT, z: lander.z };
}

export function clear(state: MissionState, a: Point, b: Point): boolean {
  const c = state.combat;
  return lineIsClear(state.params.level, state.craters, a, b, c.LOS_STEP, c.LOS_MARGIN);
}

export function lowerOnGround(state: MissionState, x: number, z: number, height: number): number {
  return groundY(state.params.level, state.craters, x, z) + height;
}

/** A shot that hits: the deflector takes it, or the hull does (spec 18.7). */
export function takeShot(state: MissionState, events: GameEvent[]): void {
  state.invulnerable = state.constants.INVULNERABLE_TIME;
  if (state.deflectorCharges > 0) {
    state.deflectorCharges -= 1;
    events.push({ type: 'DeflectorAbsorbed', charges: state.deflectorCharges });
    return;
  }
  loseHp(state, events, 'alien');
}

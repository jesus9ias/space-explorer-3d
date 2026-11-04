import type { GameEvent } from '../core/mission/events';
import type { MissionState } from '../core/mission/types';
import type { Position } from './calc/interpolate';

/** What every view reads to draw one frame. Views never change the state (spec 3.7). */
export interface Frame {
  state: MissionState;
  previous: MissionState;
  alpha: number;
  /** Real seconds since the last frame. 0 while paused. */
  seconds: number;
  lander: Position;
  /** True from the cut to the atmosphere on. */
  onPlanet: boolean;
  /** How far the terrain patch has faded in, from 0 to 1. */
  terrainFade: number;
}

export interface View {
  update(frame: Frame): void;
  onEvents?(events: readonly GameEvent[], frame: Frame): void;
  /** A new mission started. */
  reset?(): void;
}

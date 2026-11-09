import { setWorldConstructor } from '@cucumber/cucumber';
import type { GameEvent } from '../../../src/core/mission/events';
import type { InputFrame, MissionState } from '../../../src/core/mission/types';
import type { LevelConfig } from '../../../src/content/types';
import type { Save } from '../../../src/meta/save';
import { NO_INPUT, run, stepOnce } from '../../support/mission-builder';

export class SimWorld {
  state!: MissionState;
  events: GameEvent[] = [];
  history: MissionState[] = [];
  /** Values saved by a Given or When step, to compare in a Then step. */
  baseline!: MissionState;
  /** The state when the scenario began. */
  initial!: MissionState;
  boostRatio?: number;
  save?: Save;
  saveText?: string;
  saveWarnings?: string[];
  moduleLevel?: LevelConfig;
  pilotPhases?: string[];
  groundBefore?: number;
  finalStates?: [MissionState, MissionState];
  /** Strike logs of two runs, compared by WEA-01. */
  strikes?: [unknown[], unknown[]];

  begin(state: MissionState): void {
    this.state = state;
    this.baseline = state;
    this.initial = state;
    this.events = [];
    this.history = [];
  }

  advance(seconds: number, frame: InputFrame = NO_INPUT): void {
    this.baseline = this.state;
    const result = run(this.state, frame, seconds);
    this.record(result);
  }

  stepOnce(frame: InputFrame = NO_INPUT): void {
    this.record(stepOnce(this.state, frame));
  }

  private record(result: { state: MissionState; events: GameEvent[]; history: MissionState[] }) {
    this.state = result.state;
    this.events.push(...result.events);
    this.history.push(...result.history);
  }
}

setWorldConstructor(SimWorld);

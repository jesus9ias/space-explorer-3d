import type { GameEvent } from './events';
import type { DamageSource, FailureCause, MissionPhase, MissionState } from './types';

export function setPhase(state: MissionState, events: GameEvent[], to: MissionPhase): void {
  events.push({ type: 'PhaseChanged', from: state.phase, to });
  state.phase = to;
  state.phaseTime = 0;
}

export function explode(state: MissionState, events: GameEvent[], cause: FailureCause): void {
  state.failure = cause;
  state.propulsion = null;
  state.lasing = false;
  state.boosting = false;
  events.push({ type: 'Exploded', cause });
  setPhase(state, events, 'EXPLODING');
}

const CAUSE_OF_DAMAGE: Record<DamageSource, FailureCause> = {
  asteroid: 'collision',
  pirate: 'collision',
  bolt: 'collision',
  landing: 'hard-landing',
  'lake-bed': 'lake-bed',
  alien: 'shot',
  lightning: 'lightning',
  meteor: 'meteor',
};

/** Removes 1 HP, and destroys the lander when none remain. */
export function loseHp(state: MissionState, events: GameEvent[], source: DamageSource): void {
  state.hp -= 1;
  events.push({ type: 'Damaged', source, hp: state.hp });
  if (state.hp <= 0) explode(state, events, CAUSE_OF_DAMAGE[source]);
}

export function failWithoutExplosion(
  state: MissionState,
  events: GameEvent[],
  cause: FailureCause,
): void {
  state.failure = cause;
  state.propulsion = null;
  state.lasing = false;
  events.push({ type: 'MissionFailed', cause });
  setPhase(state, events, 'FAILED');
}

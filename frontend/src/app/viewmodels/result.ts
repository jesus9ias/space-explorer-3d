import { keyInCargo } from '../../core/mission/escape';
import type { MissionState } from '../../core/mission/types';
import type { ResultView } from '../../ui/view-types';

/** The result screen of a finished mission, or null while it is live (spec 11). */
export function resultView(state: MissionState): ResultView | null {
  const collected = state.minerals.filter((mineral) => mineral.collected).length;
  const required = state.minerals.length;
  const itemsLost = state.items.filter((item) => item.collected).length;

  switch (state.phase) {
    case 'COMPLETE':
      return {
        kind: 'complete',
        collected,
        required,
        seconds: Math.round(state.time),
        hp: state.hp,
        fuelPercent: Math.round((state.fuel / state.params.fuel) * 100),
        itemsLost: 0,
        ...(keyInCargo(state) && { wormholeOpen: true as const }),
      };
    case 'FAILED':
      return {
        kind: 'failed',
        cause: state.failure ?? 'crash',
        mineralsLost: collected,
        itemsLost,
      };
    case 'ABORTED':
      return { kind: 'aborted', collected, required, itemsLost };
    default:
      return null;
  }
}

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { newMission, withState } from '../../../../features/support/mission-builder';
import { resultView } from '../result';

describe('T-VM: resultView', () => {
  const ended = (patch: Parameters<typeof withState>[1]) => withState(newMission(), patch);

  it('is null while the mission is live', () => {
    expect(resultView(newMission())).toBe(null);
    expect(resultView(ended({ phase: 'EXPLODING', failure: 'crash' }))).toBe(null);
  });

  it('reports a completed mission', () => {
    const state = newMission();
    const view = resultView(
      withState(state, {
        phase: 'COMPLETE',
        time: 150.4,
        fuel: 40,
        minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
      }),
    );
    expect(view).toEqual({
      kind: 'complete',
      collected: 4,
      required: 4,
      seconds: 150,
      hp: 3,
      fuelPercent: 40,
      itemsLost: 0,
    });
  });

  it.each([
    ['collision'],
    ['crash'],
    ['hard-landing'],
    ['lake-bed'],
    ['stranded'],
    ['battery'],
  ] as const)('explains the failure %s, with a tip', (cause) => {
    expect(resultView(ended({ phase: 'FAILED', failure: cause }))).toMatchObject({
      kind: 'failed',
      cause,
    });
  });

  it('reports what cargo was lost', () => {
    const state = newMission();
    const view = resultView(
      withState(state, {
        phase: 'FAILED',
        failure: 'crash',
        minerals: state.minerals.map((mineral, i) => ({ ...mineral, collected: i < 2 })),
        items: [
          {
            id: 'i',
            moduleId: 'gyro',
            type: 'surface',
            requires: [],
            x: 0,
            y: 0,
            z: 0,
            exposed: true,
            collected: true,
            beaconTime: 0,
          },
        ],
      }),
    );
    expect(view).toMatchObject({ kind: 'failed', mineralsLost: 2, itemsLost: 1 });
  });

  it('reports an early escape with the counts', () => {
    const state = newMission();
    const view = resultView(
      withState(state, {
        phase: 'ABORTED',
        minerals: state.minerals.map((mineral, i) => ({ ...mineral, collected: i === 0 })),
      }),
    );
    expect(view).toEqual({ kind: 'aborted', collected: 1, required: 4, itemsLost: 0 });
  });
});

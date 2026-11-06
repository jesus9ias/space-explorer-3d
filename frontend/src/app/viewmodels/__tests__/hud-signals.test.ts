// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  ground,
  input,
  mineralAt,
  newMission,
  parkedAt,
  stepOnce,
  withMinerals,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import type { GameEvent } from '../../../core/mission/events';
import type { ItemState, MissionState } from '../../../core/mission/types';
import { hudView, messageForEvent, promptForTouch, type HudExtras } from '../hud';

const extras: HudExtras = { message: null, damageCount: 0, laserHeld: false };
const PRESS_Q = input({ radarPressed: true });
const parked = (level = {}) => parkedAt(newMission({ level: { wind: 0, ...level } }));

const itemAt = (state: MissionState, x: number, z = 0): ItemState => ({
  id: 'i',
  moduleId: 'gyro',
  type: 'surface',
  requires: [],
  x,
  y: ground(state, x, z) + C.CRYSTAL_HEIGHT,
  z,
  exposed: true,
  collected: false,
  beaconTime: 0,
});

const buriedUnder = (state: MissionState, partial: Partial<ItemState> = {}): ItemState => ({
  ...itemAt(state, 0),
  type: 'buried',
  requires: ['laser'],
  y: ground(state, 0, 0) - C.BURIED_DEPTH,
  exposed: false,
  detected: true,
  ...partial,
});

const noBuriedMinerals = (state: MissionState) =>
  withMinerals(state, [mineralAt(state, 'surface', 60, 0)]);

describe('T-VM: module signal in the HUD', () => {
  const signal = (state: MissionState) => hudView(state, extras).planet?.signal;

  it('says none and recovered', () => {
    expect(signal(parked())).toEqual({ kind: 'none' });
    const items = [{ id: 'a', moduleId: 'gyro', type: 'surface', requires: [], x: 9, z: 0 }];
    const kept = parkedAt(
      newMission({ level: { wind: 0, items } as never, collectedItems: ['a'] }),
    );
    expect(signal(kept)).toEqual({ kind: 'recovered' });
  });

  it('shows nothing when all that remained is in cargo', () => {
    const state = parked();
    const items = [{ ...itemAt(state, 40), collected: true }];
    expect(signal(withState(state, { items }))).toBe(null);
  });

  it('shows an unknown signal with its last reading and no position', () => {
    const state = parked();
    const start = withState(state, { items: [itemAt(state, 70)] });
    expect(signal(start)).toEqual({ kind: 'unknown', reading: null, angleDegrees: null });
    expect(signal(stepOnce(start, PRESS_Q).state)).toEqual({
      kind: 'unknown',
      reading: 'strong',
      angleDegrees: null,
    });
  });

  it('adds the angle of an unknown signal with the Radar Array', () => {
    const base = parkedAt(
      newMission({ level: { wind: 0 }, params: { radarShowsDirection: true } }),
    );
    const start = withState(base, { items: [itemAt(base, 0, 150)] });
    expect(signal(stepOnce(start, PRESS_Q).state)).toMatchObject({
      reading: 'weak',
      angleDegrees: 90,
    });
  });

  it('shows a located item with distance, angle, site and whether it can be reached', () => {
    const state = parked();
    const start = withState(state, { items: [{ ...itemAt(state, 0, 40), detected: true }] });
    expect(signal(start)).toEqual({
      kind: 'located',
      siteType: 'surface',
      distance: 40,
      angleDegrees: 90,
      reachable: true,
    });
  });
});

describe('T-VM: last distance to a buried mineral', () => {
  const echo = (state: MissionState) => hudView(state, extras).planet?.mineralEcho;
  const buriedAt = (x: number, z = 0) => {
    const state = parked();
    return withMinerals(state, [mineralAt(state, 'buried', x, z)]);
  };

  it('is empty before a pulse', () => {
    expect(echo(buriedAt(92))).toBeFalsy();
  });

  it('keeps the rounded distance after a pulse', () => {
    expect(echo(stepOnce(buriedAt(92), PRESS_Q).state)).toEqual({ metres: 90, angleDegrees: null });
  });

  it('shows the angle with the Radar Array', () => {
    const base = parkedAt(
      newMission({ level: { wind: 0 }, params: { radarShowsDirection: true } }),
    );
    const start = withMinerals(base, [mineralAt(base, 'buried', 0, 92)]);
    expect(echo(stepOnce(start, PRESS_Q).state)).toEqual({ metres: 90, angleDegrees: 90 });
  });

  it('goes away when that mineral is no longer hidden', () => {
    const pulsed = stepOnce(buriedAt(92), PRESS_Q).state;
    const dug = withMinerals(
      pulsed,
      pulsed.minerals.map((mineral) => ({
        ...mineral,
        exposed: true,
      })),
    );
    expect(echo(dug)).toBeFalsy();
  });
});

describe('T-VM: prompts for modules', () => {
  const prompt = (state: MissionState) => hudView(state, extras).prompt;

  it('suggests the radar while a module is not located', () => {
    const state = noBuriedMinerals(parked());
    expect(prompt(withState(state, { items: [itemAt(state, 150)] }))?.key).toBe('hopSignal');
  });

  it('prefers the prompt for buried minerals', () => {
    const state = parked();
    const start = withState(withMinerals(state, [mineralAt(state, 'buried', 60, 0)]), {
      items: [itemAt(state, 150)],
    });
    expect(prompt(start)?.key).toBe('hopRadar');
  });

  it('goes back to the plain prompt once the module is located', () => {
    const state = noBuriedMinerals(parked());
    const items = [{ ...itemAt(state, 150), detected: true }];
    expect(prompt(withState(state, { items }))?.key).toBe('hop');
  });

  it('asks to dig over a located buried item', () => {
    const state = noBuriedMinerals(parked());
    expect(prompt(withState(state, { items: [buriedUnder(state)] }))?.key).toBe('dig');
  });

  it('does not ask to dig before the item is located, or with an empty laser', () => {
    const state = noBuriedMinerals(parked());
    const unknown = [buriedUnder(state, { detected: false })];
    expect(prompt(withState(state, { items: unknown }))?.key).toBe('hopSignal');
    const empty = withState(state, { items: [buriedUnder(state)], laser: 0 });
    expect(prompt(empty)?.key).toBe('hop');
  });

  it('says a tool is missing over a located item it cannot reach', () => {
    const state = noBuriedMinerals(parked({ tools: [], battery: 0, laser: 0 }));
    const start = withState(state, { items: [buriedUnder(state)] });
    expect(prompt(start)?.key).toBe('signalNeedsTool');
  });

  it('asks to dig in ESCAPE too', () => {
    const state = parked();
    const start = withState(state, { phase: 'ESCAPE', items: [buriedUnder(state)] });
    expect(prompt(start)?.key).toBe('dig');
  });

  it('has a touch version of the radar prompt', () => {
    const state = noBuriedMinerals(parked());
    const view = hudView(withState(state, { items: [itemAt(state, 150)] }), extras);
    expect(promptForTouch(view).prompt?.key).toBe('touch_hopSignal');
  });
});

describe('T-VM: radar messages with a module signal', () => {
  const pulse = (result: Extract<GameEvent, { type: 'RadarPulse' }>): string | undefined =>
    messageForEvent(result)?.key;

  it.each([
    [{ result: 'found', count: 1 }, 'located', 'radarFound'],
    [{ result: 'no-signal' }, 'located', 'radarSignalLocated'],
    [{ result: 'distance', distance: 90 }, 'located', 'radarSignalLocated'],
    [{ result: 'distance', distance: 90 }, 'strong', 'radarDistance'],
    [{ result: 'distance', distance: 90 }, 'weak', 'radarDistance'],
    [{ result: 'no-signal' }, 'strong', 'radarSignalStrong'],
    [{ result: 'no-signal' }, 'weak', 'radarSignalWeak'],
  ] as const)('%o with %s shows %s', (result, reading, key) => {
    expect(pulse({ type: 'RadarPulse', ...result, signal: { reading } })).toBe(key);
  });

  it('recalls a module left behind', () => {
    expect(messageForEvent({ type: 'SignalLeftBehind' })?.key).toBe('escapeSignalLeft');
  });
});

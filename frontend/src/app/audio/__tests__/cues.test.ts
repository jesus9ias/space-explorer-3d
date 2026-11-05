import { describe, expect, it } from 'vitest';
import {
  inAir,
  inLake,
  input,
  newMission,
  parkedAt,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { WARNING_INTERVAL_SECONDS } from '../../../content/audio';
import type { GameEvent } from '../../../core/mission/events';
import { cuesFor, NEW_CUE_MEMORY } from '../cues';

const ids = (events: GameEvent[]) => cuesFor(events, newMission()).cues.map((cue) => cue.id);

describe('T-AUD: cuesFor', () => {
  it('has a sound for every event of the table in section 9.4', () => {
    expect(ids([{ type: 'Damaged', source: 'pirate', hp: 1 }])).toEqual(['crash']);
    expect(ids([{ type: 'Damaged', source: 'lake-bed', hp: 1 }])).toEqual(['lake_bed']);
    expect(ids([{ type: 'ItemCollected', id: 'a', moduleId: 'gyro' }])).toEqual(['item']);
    expect(ids([{ type: 'ItemExposed', id: 'a' }])).toEqual(['expose']);
    expect(ids([{ type: 'EscapeWarning', metresLeft: 3 }])).toEqual(['warning']);
    expect(ids([{ type: 'PhaseChanged', from: 'DEPARTURE', to: 'ORBIT' }])).toEqual(['airlock']);
  });

  it('leaves the sound of a hard landing to the landing, not to its damage', () => {
    expect(
      ids([
        { type: 'Damaged', source: 'landing', hp: 1 },
        { type: 'Landed', impact: 9, hard: true },
      ]),
    ).toEqual(['land_hard']);
  });

  it('varies the crash by obstacle', () => {
    const rate = (source: 'asteroid' | 'pirate') =>
      cuesFor([{ type: 'Damaged', source, hp: 1 }], newMission()).cues[0]!.rate;
    expect(rate('asteroid')).not.toBe(rate('pirate'));
  });

  it('pings higher when the radar has something in range', () => {
    const rate = (event: GameEvent) => cuesFor([event], newMission()).cues[0]!.rate;
    expect(rate({ type: 'RadarPulse', result: 'found', count: 1 })).toBeGreaterThan(
      rate({ type: 'RadarPulse', result: 'no-signal' }),
    );
  });

  it('asks for a sting on mission complete and on failure', () => {
    const sting = (event: GameEvent) => cuesFor([event], newMission()).sting;
    expect(sting({ type: 'MissionCompleted' })).toBe('complete');
    expect(sting({ type: 'MissionFailed', cause: 'crash' })).toBe('failure');
    expect(sting({ type: 'LiftedOff' })).toBeNull();
  });

  it('plays the boost loop instead of the engines while boosting in orbit', () => {
    const orbit = withState(newMission(), { phase: 'ORBIT', boosting: true, moveHeld: true });
    expect(Object.keys(cuesFor([], orbit).loops)).toEqual(['boost']);
    const steering = withState(orbit, { boosting: false });
    expect(Object.keys(cuesFor([], steering).loops)).toEqual(['thrusters']);
  });

  it('makes the wind louder with its strength, and silent underwater', () => {
    const air = inAir(newMission());
    const gain = (x: number) => cuesFor([], withState(air, { wind: { x, z: 0 } })).loops.wind ?? 0;
    expect(gain(4)).toBeGreaterThan(gain(1));
    expect(gain(1)).toBeGreaterThan(0);
    expect(gain(1000)).toBeLessThanOrEqual(1);

    const lake = inLake(withState(newMission(), { wind: { x: 4, z: 0 } }), 5);
    const frame = cuesFor([], lake);
    expect(frame.loops.wind).toBeUndefined();
    expect(frame.loops.underwater).toBeDefined();
    expect(frame.underwater).toBe(true);
  });

  it('has no loop once the mission has ended', () => {
    for (const phase of ['EXPLODING', 'COMPLETE', 'FAILED', 'ABORTED'] as const) {
      const ended = withState(inAir(newMission()), { phase, propulsion: 'thrusters' });
      expect(cuesFor([], ended).loops).toEqual({});
    }
  });

  it('warns about low fuel in flight, but not while parked', () => {
    const mission = newMission();
    const low = { fuel: mission.params.fuel * 0.05 };
    const warned = (state: typeof mission) =>
      cuesFor([], state).cues.some((cue) => cue.id === 'warning');
    expect(warned(withState(inAir(mission), low))).toBe(true);
    expect(warned(withState(parkedAt(mission), low))).toBe(false);
    expect(warned(inAir(mission))).toBe(false);
  });

  it('warns about a low battery only while the turbines need it', () => {
    const mission = newMission({ unlockedTools: ['turbines'] });
    const low = { battery: mission.params.battery * 0.05 };
    const warned = (state: typeof mission) =>
      cuesFor([], state).cues.some((cue) => cue.id === 'warning');
    expect(warned(withState(inLake(mission, 5), low))).toBe(true);
    expect(warned(withState(inAir(mission), low))).toBe(false);
  });

  it('warns again after the interval has passed', () => {
    const mission = newMission();
    const low = withState(inAir(mission), { fuel: mission.params.fuel * 0.05 });
    const first = cuesFor([], low, NEW_CUE_MEMORY);
    const soon = cuesFor([{ type: 'EscapeWarning', metresLeft: 1 }], low, first.memory);
    expect(soon.cues).toEqual([]);
    const later = withState(low, { time: low.time + WARNING_INTERVAL_SECONDS });
    expect(cuesFor([], later, first.memory).cues.map((cue) => cue.id)).toEqual(['warning']);
  });

  it('follows the real state of a step', () => {
    const { state } = stepOnce(inAir(newMission()), input({ thrust: true }));
    expect(cuesFor([], state).loops.thrusters).toBeGreaterThan(0);
  });
});

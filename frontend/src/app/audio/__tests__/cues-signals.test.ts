import { describe, expect, it } from 'vitest';
import { newMission } from '../../../../features/support/mission-builder';
import type { GameEvent } from '../../../core/mission/events';
import { cuesFor } from '../cues';

const rate = (event: GameEvent) => cuesFor([event], newMission()).cues[0]!.rate;
const pulse = (more: object) =>
  ({ type: 'RadarPulse', result: 'no-signal', ...more }) as Extract<
    GameEvent,
    { type: 'RadarPulse' }
  >;

describe('T-AUD: pitch of the radar', () => {
  const nothing = rate(pulse({}));

  it('rises for a strong module signal, and more with something in range', () => {
    const strong = rate(pulse({ signal: { reading: 'strong' } }));
    expect(strong).toBeGreaterThan(nothing);
    expect(rate(pulse({ signal: { reading: 'located' } }))).toBeGreaterThan(strong);
    expect(rate({ type: 'RadarPulse', result: 'found', count: 1 })).toBeGreaterThan(strong);
  });

  it('does not rise for a weak signal or a mineral out of range', () => {
    expect(rate(pulse({ signal: { reading: 'weak' } }))).toBe(nothing);
    expect(rate({ type: 'RadarPulse', result: 'distance', distance: 90 })).toBe(nothing);
  });
});

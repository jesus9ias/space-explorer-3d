// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { newCombatMission } from '../../../features/support/combat-builder';
import { parkedAt, withState } from '../../../features/support/mission-builder';
import { CUE_IDS } from '../../content/audio';
import type { GameEvent } from '../../core/mission/events';
import { cuesFor } from '../audio/cues';
import { frameFromKeys } from '../input';

const ids = (events: GameEvent[]) => cuesFor(events, newCombatMission()).cues.map((cue) => cue.id);

describe('T-INPUT: fire (spec 18.5)', () => {
  it('fires while F is held', () => {
    expect(frameFromKeys(new Set(['KeyF']), new Set()).fire).toBe(true);
  });

  it('does not fire otherwise', () => {
    expect(frameFromKeys(new Set(['KeyE']), new Set()).fire ?? false).toBe(false);
  });
});

describe('T-AUDIO: combat sounds (spec 18.11)', () => {
  it('has the new cues in the catalog', () => {
    for (const id of ['alien_charge', 'alien_shot', 'alien_destroyed', 'relic']) {
      expect(CUE_IDS).toContain(id);
    }
  });

  it('plays a sound for each combat event', () => {
    expect(ids([{ type: 'AlienCharging', id: 'a' }])).toEqual(['alien_charge']);
    expect(ids([{ type: 'AlienFired', id: 'a', hit: false }])).toEqual(['alien_shot']);
    expect(ids([{ type: 'AlienDestroyed', id: 'a', kind: 'drone', drop: null }])).toEqual([
      'alien_destroyed',
    ]);
    expect(ids([{ type: 'RelicCollected', id: 'a', relicId: 'power_cell' }])).toEqual(['relic']);
  });

  it('plays the laser loop while the lander fires', () => {
    const firing = withState(parkedAt(newCombatMission()), { firing: true });
    expect(cuesFor([], firing).loops.laser).toBe(1);
  });
});

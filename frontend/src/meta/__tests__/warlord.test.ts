// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  ownedRelics,
  relicDrops,
  relicMission,
  WARLORD_LEVEL_ID,
} from '../../../features/support/boss-builder';
import { TEST_CONSTANTS } from '../../../features/support/test-constants';
import { levelById } from '../../content/levels';
import { applyLoadout } from '../loadout';
import { isGameComplete } from '../progress';
import { createNewSave } from '../save';
import { runResultOf } from '../score';

const WARLORD = levelById(WARLORD_LEVEL_ID);
const params = (levelId: number, relics: string[]) =>
  applyLoadout(levelById(levelId), [], [], TEST_CONSTANTS, relics);

describe('T-LOAD: relics on the boss level (spec 18.6, D-57)', () => {
  it('counts the shards, the lens and the power cells in storage', () => {
    const all = params(WARLORD_LEVEL_ID, ownedRelics({ shards: 3, lens: true, cells: 7 }));
    expect(all).toMatchObject({ shards: 3, hasLens: true, powerCells: 7 });
    const some = params(WARLORD_LEVEL_ID, ownedRelics({ shards: 2, cells: 1 }));
    expect(some).toMatchObject({ shards: 2, hasLens: false, powerCells: 1 });
  });

  it('gives the boss level zeros with no relics', () => {
    expect(params(WARLORD_LEVEL_ID, [])).toMatchObject({
      shards: 0,
      hasLens: false,
      powerCells: 0,
    });
  });

  it('sets nothing on any other level', () => {
    const all = ownedRelics({ shards: 3, lens: true, cells: 7 });
    for (const id of [1, 13, 23]) {
      const each = params(id, all);
      expect(each.shards).toBeUndefined();
      expect(each.hasLens).toBeUndefined();
      expect(each.powerCells).toBeUndefined();
    }
  });

  it('keeps the old signature: no relics given, none counted', () => {
    expect(applyLoadout(WARLORD, [], [], TEST_CONSTANTS)).toMatchObject({
      shards: 0,
      powerCells: 0,
    });
  });

  it('reads the relic from the drop id, never from the level it came from', () => {
    expect(relicDrops('disruptor_shard')).toHaveLength(3);
    expect(relicDrops('prism_lens')).toHaveLength(1);
    expect(relicDrops('power_cell')).toHaveLength(7);
  });
});

describe('T-SCORE: the key row (spec 18.11)', () => {
  it('reports the key on the boss level only', () => {
    expect(runResultOf(relicMission(WARLORD_LEVEL_ID)).wormholeKey).toBe(false);
    expect(runResultOf(relicMission(23)).wormholeKey).toBeUndefined();
  });

  it('reports a key in cargo', () => {
    const state = relicMission(WARLORD_LEVEL_ID);
    const carried = { ...state, wormholeKey: { x: 0, y: 0, z: 0, collected: true } };
    expect(runResultOf(carried).wormholeKey).toBe(true);
  });
});

describe('the game is complete with the key in storage (D-55)', () => {
  const save = createNewSave({ language: 'en', theme: 'dark' });

  it('is not complete on a new save, nor with level 24 completed and no key', () => {
    expect(isGameComplete(save)).toBe(false);
    const done = {
      ...save,
      levels: { [WARLORD_LEVEL_ID]: { completions: 1, bestScore: 0, bestTime: 0, stars: 3 } },
    };
    expect(isGameComplete(done)).toBe(false);
  });

  it('is complete with the key', () => {
    expect(isGameComplete({ ...save, frontier: { ...save.frontier, wormholeKey: true } })).toBe(
      true,
    );
  });
});

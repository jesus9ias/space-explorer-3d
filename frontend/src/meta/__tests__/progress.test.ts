// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commitMission, isLevelUnlocked, resetProgress } from '../progress';
import { createNewSave } from '../save';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

describe('T-PROG: new save', () => {
  it('starts with nothing done and the given settings', () => {
    expect(fresh()).toEqual({
      version: 1,
      introSeen: false,
      settings: {
        language: 'en',
        theme: 'dark',
        playerName: 'Explorer',
        quality: 'medium',
        musicVolume: 0.5,
        sfxVolume: 0.8,
        reducedFlash: false,
      },
      tools: [],
      levels: {},
      storage: { minerals: {}, modules: [], itemsCollected: [] },
      loadout: [],
      topRuns: [],
      achievements: {},
      stats: { explosions: 0 },
      frontier: { relics: [], wormholeKey: false, aliensDestroyed: 0, transmissionsSeen: [] },
    });
  });
});

describe('T-PROG: unlocking', () => {
  it('level 1 is always unlocked', () => {
    expect(isLevelUnlocked(fresh(), 1)).toBe(true);
  });

  it('others start locked', () => {
    for (let id = 2; id <= 12; id++) expect(isLevelUnlocked(fresh(), id)).toBe(false);
  });

  it('completing a level unlocks only the next', () => {
    const save = commitMission(fresh(), 1, 'COMPLETE');
    expect(isLevelUnlocked(save, 2)).toBe(true);
    expect(isLevelUnlocked(save, 3)).toBe(false);
  });

  it.each(['FAILED', 'ABORTED'] as const)('%s unlocks nothing', (ending) => {
    expect(isLevelUnlocked(commitMission(fresh(), 1, ending), 2)).toBe(false);
  });

  it('a completed level stays open', () => {
    expect(isLevelUnlocked(commitMission(fresh(), 1, 'COMPLETE'), 1)).toBe(true);
  });
});

describe('T-PROG: commitMission', () => {
  it('counts completions', () => {
    const once = commitMission(fresh(), 1, 'COMPLETE');
    expect(once.levels[1]?.completions).toBe(1);
    expect(commitMission(once, 1, 'COMPLETE').levels[1]?.completions).toBe(2);
  });

  it.each(['FAILED', 'ABORTED'] as const)('%s returns the save unchanged', (ending) => {
    const save = fresh();
    expect(commitMission(save, 1, ending)).toBe(save);
  });

  it('does not change its input', () => {
    const save = fresh();
    commitMission(save, 1, 'COMPLETE');
    expect(save.levels).toEqual({});
  });
});

describe('T-PROG: resetProgress', () => {
  it('erases progress and keeps the settings', () => {
    const played = commitMission(fresh(), 1, 'COMPLETE');
    const save = { ...played, settings: { ...played.settings, language: 'es' as const } };
    const reset = resetProgress(save);
    expect(reset.levels).toEqual({});
    expect(reset.settings.language).toBe('es');
  });

  it('keeps the intro as seen, because it is not progress', () => {
    expect(resetProgress({ ...fresh(), introSeen: true }).introSeen).toBe(true);
  });
});

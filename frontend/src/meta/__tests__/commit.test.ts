// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commitMission } from '../progress';
import { createNewSave } from '../save';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });
const tank = { id: 'verdania.fuel_tank_1', moduleId: 'fuel_tank_1' } as const;

describe('T-PROG: the commit rule (spec 7.4)', () => {
  it('commits items to storage on completion', () => {
    const save = commitMission(fresh(), 1, 'COMPLETE', [tank]);
    expect(save.storage.modules).toEqual(['fuel_tank_1']);
    expect(save.storage.itemsCollected).toEqual(['verdania.fuel_tank_1']);
  });

  it('adds the required minerals of the level to the totals', () => {
    const once = commitMission(fresh(), 1, 'COMPLETE');
    expect(once.storage.minerals).toEqual({ verdanite: 2 });
    expect(commitMission(once, 1, 'COMPLETE').storage.minerals).toEqual({ verdanite: 4 });
  });

  it('keeps minerals of different kinds apart', () => {
    const save = commitMission(commitMission(fresh(), 1, 'COMPLETE'), 2, 'COMPLETE');
    expect(save.storage.minerals).toEqual({ verdanite: 2, ferrumite: 3 });
  });

  it.each(['FAILED', 'ABORTED'] as const)('%s commits no cargo', (ending) => {
    const save = fresh();
    expect(commitMission(save, 1, ending, [tank])).toBe(save);
  });

  it('never lists a module twice', () => {
    const once = commitMission(fresh(), 1, 'COMPLETE', [tank]);
    expect(commitMission(once, 1, 'COMPLETE', [tank]).storage.modules).toEqual(['fuel_tank_1']);
  });

  it('commits on a replay too', () => {
    const replay = commitMission(commitMission(fresh(), 1, 'COMPLETE'), 1, 'COMPLETE', [tank]);
    expect(replay.storage.modules).toEqual(['fuel_tank_1']);
    expect(replay.levels[1]?.completions).toBe(2);
  });
});

describe('T-PROG: tool unlocking', () => {
  it('unlocks the tools of a completed level', () => {
    expect(commitMission(fresh(), 3, 'COMPLETE').tools).toEqual(['turbines', 'laser']);
  });

  it('never lists a tool twice', () => {
    const twice = commitMission(commitMission(fresh(), 3, 'COMPLETE'), 3, 'COMPLETE');
    expect(twice.tools).toEqual(['turbines', 'laser']);
  });

  it('unlocks nothing on a level with no tools', () => {
    expect(commitMission(fresh(), 1, 'COMPLETE').tools).toEqual([]);
  });

  it.each(['FAILED', 'ABORTED'] as const)('%s unlocks no tool', (ending) => {
    expect(commitMission(fresh(), 3, ending).tools).toEqual([]);
  });
});

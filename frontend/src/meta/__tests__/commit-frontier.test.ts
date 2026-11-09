// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commitMission } from '../progress';
import { createNewSave } from '../save';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });
const CELL = 'umbra.power_cell';

describe('T-PROG: relics and aliens at commit (spec 18.6)', () => {
  it('commits the relics in cargo and counts the aliens destroyed', () => {
    const save = commitMission(fresh(), 13, 'COMPLETE', [], {
      frontier: { relics: [CELL], aliensDestroyed: 4 },
    });
    expect(save.frontier).toMatchObject({ relics: [CELL], aliensDestroyed: 4 });
  });

  it('adds up aliens over completed missions, and never repeats a relic', () => {
    const once = commitMission(fresh(), 13, 'COMPLETE', [], {
      frontier: { relics: [CELL], aliensDestroyed: 4 },
    });
    const twice = commitMission(once, 13, 'COMPLETE', [], {
      frontier: { relics: [CELL], aliensDestroyed: 3 },
    });
    expect(twice.frontier).toMatchObject({ relics: [CELL], aliensDestroyed: 7 });
  });

  it.each(['FAILED', 'ABORTED'] as const)('commits nothing on %s', (ending) => {
    const save = commitMission(fresh(), 13, ending, [], {
      frontier: { relics: [CELL], aliensDestroyed: 4 },
    });
    expect(save.frontier).toEqual(fresh().frontier);
  });

  it('counts every required mineral of a level with carried ones', () => {
    const save = commitMission(fresh(), 13, 'COMPLETE');
    expect(save.storage.minerals.umbrite).toBe(4);
  });
});

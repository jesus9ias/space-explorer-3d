// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { alienAt, newCombatMission, withAliens } from '../../../../features/support/combat-builder';
import { parkedAt, withState } from '../../../../features/support/mission-builder';
import { EMPTY_RUN_STATS } from '../../../meta/achievements';
import { commitMission } from '../../../meta/progress';
import { createNewSave } from '../../../meta/save';
import type { RunResult } from '../../../meta/score';
import { parseSave } from '../../persistence/save-io';
import { hudView, type HudExtras } from '../hud';
import { completeSummaryView } from '../score';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });
const extras: HudExtras = { message: null, damageCount: 0, laserHeld: false };

const result: RunResult = {
  requiredMinerals: 4,
  itemsInCargo: 0,
  fuelLeftPercent: 20,
  hpLeft: 3,
  hpLost: 0,
  parTime: 235,
  time: 200,
};

function summary(run: RunResult, levelId = 13) {
  const before = fresh();
  const after = commitMission(before, levelId, 'COMPLETE', [], {
    run: { result: run, stats: EMPTY_RUN_STATS },
  });
  return completeSummaryView(before, after, levelId, [], run);
}

describe('T-VM: the score rows of Region II (spec 18.11)', () => {
  it('adds the aliens row after the time row', () => {
    const { rows, total } = summary({ ...result, aliensDestroyed: 5 });
    expect(rows.map((row) => row.key)).toEqual([
      'base',
      'minerals',
      'items',
      'fuel',
      'hp',
      'time',
      'aliens',
    ]);
    expect(rows.at(-1)).toEqual({ key: 'aliens', value: 5, points: 250 });
    expect(rows.reduce((sum, row) => sum + row.points, 0)).toBe(total);
  });

  it('adds the key row when the run says whether the key is in cargo', () => {
    const { rows } = summary({ ...result, aliensDestroyed: 2, wormholeKey: true }, 24);
    expect(rows.at(-1)).toEqual({ key: 'key', value: 1, points: 1500 });
  });

  it('shows neither row in a run without them', () => {
    expect(summary(result, 1).rows.map((row) => row.key)).not.toContain('aliens');
  });
});

describe('T-VM: the deflector on the HUD (spec 18.7)', () => {
  it('shows the deflector charges left on a planet with aliens', () => {
    const base = parkedAt(newCombatMission());
    const state = withAliens(withState(base, { deflectorCharges: 1 }), [
      alienAt(base, 'sentinel', base.lander.x + 30, base.lander.z),
    ]);
    expect(hudView(state, extras).planet?.combat?.deflector).toBe(1);
    const spent = withState(state, { deflectorCharges: 0 });
    expect(hudView(spent, extras).planet?.combat?.deflector).toBe(0);
  });
});

describe('T-SAVE: the modules of Region II (spec 18.7)', () => {
  it('keeps the new modules in storage and in the loadout', () => {
    const save = {
      ...fresh(),
      storage: { ...fresh().storage, modules: ['deflector', 'targeting', 'fuel_tank_3'] },
      loadout: ['deflector', 'targeting'],
    };
    const { save: parsed, warnings } = parseSave(JSON.stringify(save), fresh());
    expect(warnings).toEqual([]);
    expect(parsed.storage.modules).toEqual(['deflector', 'targeting', 'fuel_tank_3']);
    expect(parsed.loadout).toEqual(['deflector', 'targeting']);
  });
});

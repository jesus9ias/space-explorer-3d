// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { newMission, withState } from '../../../features/support/mission-builder';
import { ACHIEVEMENTS } from '../../content/achievements';
import { levelById, levelsOfRegion } from '../../content/levels';
import { MODULES } from '../../content/modules';
import type { GameEvent } from '../../core/mission/events';
import { EMPTY_RUN_STATS, trackRun, type CompletedRun, type RunStats } from '../achievements';
import { commitMission, type FrontierCargo } from '../progress';
import { createNewSave, type Save } from '../save';
import type { RunResult } from '../score';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

const plainResult: RunResult = {
  requiredMinerals: 4,
  itemsInCargo: 0,
  fuelLeftPercent: 40,
  hpLeft: 2,
  hpLost: 1,
  parTime: 180,
  time: 300,
};

const run = (stats: Partial<RunStats> = {}): CompletedRun => ({
  result: plainResult,
  stats: { ...EMPTY_RUN_STATS, ...stats },
});

function earned({
  save = fresh(),
  levelId = 14,
  completed = run(),
  frontier,
}: {
  save?: Save;
  levelId?: number;
  completed?: CompletedRun | null;
  frontier?: FrontierCargo;
} = {}): string[] {
  const after = commitMission(save, levelId, 'COMPLETE', [], {
    run: completed ?? undefined,
    date: 'today',
    frontier,
  });
  return Object.keys(after.achievements);
}

/** Every alien of a level, as the run would have tracked them. */
const destroyedOf = (levelId: number, keep: (kind: string) => boolean = () => true) =>
  (levelById(levelId).aliens ?? [])
    .filter((alien) => keep(alien.kind))
    .map((alien) => ({ id: alien.id, kind: alien.kind }));

const owning = (modules: readonly string[]): Save => {
  const save = fresh();
  return {
    ...save,
    storage: { ...save.storage, modules: [...modules] as Save['storage']['modules'] },
  };
};

describe('T-ACH: the catalog of Region II (spec 18.11)', () => {
  it('adds the 9 achievements after those of Region I', () => {
    expect(ACHIEVEMENTS.slice(18).map((achievement) => achievement.id)).toEqual([
      'beyond',
      'xaugork_hunter',
      'clean_sweep',
      'pacifist',
      'lightning_rod',
      'relic_hunter',
      'all_stars_2',
      'full_bay_2',
      'warlord',
    ]);
  });

  it('hides only the Diplomat among them', () => {
    const hidden = ACHIEVEMENTS.slice(18).filter((achievement) => achievement.hidden);
    expect(hidden.map((achievement) => achievement.id)).toEqual(['pacifist']);
  });
});

describe('T-ACH: tracking a run of Region II', () => {
  const track = (events: GameEvent[], stats = EMPTY_RUN_STATS) =>
    trackRun(stats, withState(newMission(), {}), events, 0.5);

  it('counts engine faults', () => {
    const once = track([{ type: 'EngineFault' }]);
    expect(track([{ type: 'EngineFault' }], once).engineFaults).toBe(2);
  });

  it('keeps each alien destroyed, with its kind', () => {
    const stats = track([
      { type: 'AlienDestroyed', id: 'a', kind: 'carrier', drop: null },
      { type: 'AlienDestroyed', id: 'b', kind: 'sentinel', drop: null },
    ]);
    expect(stats.aliensDestroyed).toEqual([
      { id: 'a', kind: 'carrier' },
      { id: 'b', kind: 'sentinel' },
    ]);
  });

  it('starts empty', () => {
    expect(EMPTY_RUN_STATS.engineFaults).toBe(0);
    expect(EMPTY_RUN_STATS.aliensDestroyed).toEqual([]);
  });
});

describe('T-ACH: each achievement of Region II (spec 18.11)', () => {
  it('beyond: complete level 13', () => {
    expect(earned({ levelId: 13 })).toContain('beyond');
    expect(earned({ levelId: 14 })).not.toContain('beyond');
    expect(earned({ levelId: 12 })).not.toContain('beyond');
  });

  it('xaugork_hunter: 50 aliens over completed missions', () => {
    const save = fresh();
    const at49 = { ...save, frontier: { ...save.frontier, aliensDestroyed: 47 } };
    expect(earned({ save: at49, frontier: { relics: [], aliensDestroyed: 2 } })).not.toContain(
      'xaugork_hunter',
    );
    expect(earned({ save: at49, frontier: { relics: [], aliensDestroyed: 3 } })).toContain(
      'xaugork_hunter',
    );
  });

  it('clean_sweep: every alien of a Region II level', () => {
    const all = destroyedOf(14);
    expect(earned({ levelId: 14, completed: run({ aliensDestroyed: all }) })).toContain(
      'clean_sweep',
    );
    expect(
      earned({ levelId: 14, completed: run({ aliensDestroyed: all.slice(1) }) }),
    ).not.toContain('clean_sweep');
    expect(earned({ levelId: 14, completed: null })).not.toContain('clean_sweep');
  });

  it('clean_sweep: drones of the Warlord do not make up for a missing alien', () => {
    const missing = [
      ...destroyedOf(14).slice(1),
      { id: 'warlord.drone.1', kind: 'drone' as const },
    ];
    expect(earned({ levelId: 14, completed: run({ aliensDestroyed: missing }) })).not.toContain(
      'clean_sweep',
    );
  });

  it('clean_sweep: never on a level with no aliens', () => {
    expect(earned({ levelId: 3, completed: run() })).not.toContain('clean_sweep');
  });

  it('pacifist: carriers only, on a Region II level', () => {
    const carriers = destroyedOf(14, (kind) => kind === 'carrier');
    expect(earned({ levelId: 14, completed: run({ aliensDestroyed: carriers }) })).toContain(
      'pacifist',
    );
    expect(earned({ levelId: 14, completed: run({ aliensDestroyed: [] }) })).toContain('pacifist');
    expect(
      earned({ levelId: 14, completed: run({ aliensDestroyed: destroyedOf(14) }) }),
    ).not.toContain('pacifist');
    expect(earned({ levelId: 3, completed: run() })).not.toContain('pacifist');
  });

  it('lightning_rod: complete a mission after 3 engine faults', () => {
    expect(earned({ completed: run({ engineFaults: 3 }) })).toContain('lightning_rod');
    expect(earned({ completed: run({ engineFaults: 2 }) })).not.toContain('lightning_rod');
  });

  it('relic_hunter: own every relic', () => {
    const relics = levelsOfRegion(2).flatMap((level) =>
      (level.aliens ?? []).flatMap((alien) =>
        alien.drop && 'relic' in alien.drop ? [`${level.slug}.${alien.drop.relic}`] : [],
      ),
    );
    expect(relics).toHaveLength(11);
    const save = fresh();
    const allButOne = { ...save, frontier: { ...save.frontier, relics: relics.slice(1) } };
    expect(earned({ save: allButOne })).not.toContain('relic_hunter');
    expect(
      earned({ save: allButOne, frontier: { relics: [relics[0]!], aliensDestroyed: 0 } }),
    ).toContain('relic_hunter');
  });

  it('all_stars_2: 3 stars on all 12 levels of Region II', () => {
    const save = fresh();
    const starred = (count: number): Save => ({
      ...save,
      levels: Object.fromEntries(
        levelsOfRegion(2)
          .slice(0, count)
          .map((level) => [level.id, { completions: 1, bestScore: 1, bestTime: 1, stars: 3 }]),
      ),
    });
    const fast: CompletedRun = {
      result: { ...plainResult, hpLost: 0, time: 100 },
      stats: EMPTY_RUN_STATS,
    };
    expect(earned({ save: starred(11), levelId: 24, completed: fast })).toContain('all_stars_2');
    expect(earned({ save: starred(10), levelId: 24, completed: fast })).not.toContain(
      'all_stars_2',
    );
  });

  it('full_bay keeps to the 12 modules of Region I, full_bay_2 asks for all 20', () => {
    expect(MODULES).toHaveLength(20);
    const regionOne = MODULES.slice(0, 12).map((module) => module.id);
    const all = MODULES.map((module) => module.id);
    expect(earned({ save: owning(regionOne) })).toContain('full_bay');
    expect(earned({ save: owning(regionOne) })).not.toContain('full_bay_2');
    expect(earned({ save: owning(all.slice(1)) })).not.toContain('full_bay');
    expect(earned({ save: owning(all) })).toContain('full_bay_2');
    expect(earned({ save: owning(all.slice(0, 19)) })).not.toContain('full_bay_2');
  });

  it('warlord: a completed mission with the key in cargo', () => {
    const key = { relics: [], aliensDestroyed: 0, wormholeKey: true };
    expect(earned({ levelId: 24, frontier: key })).toContain('warlord');
    expect(earned({ levelId: 24, frontier: { ...key, wormholeKey: false } })).not.toContain(
      'warlord',
    );
    expect(earned({ levelId: 24 })).not.toContain('warlord');
  });
});

describe('T-PROG: the wormhole key at commit (spec 18.8)', () => {
  it('commits the key in cargo, and keeps it', () => {
    const once = commitMission(fresh(), 24, 'COMPLETE', [], {
      frontier: { relics: [], aliensDestroyed: 0, wormholeKey: true },
    });
    expect(once.frontier.wormholeKey).toBe(true);
    const again = commitMission(once, 24, 'COMPLETE', [], {
      frontier: { relics: [], aliensDestroyed: 0 },
    });
    expect(again.frontier.wormholeKey).toBe(true);
  });

  it('loses the key with a failure', () => {
    const failed = commitMission(fresh(), 24, 'FAILED', [], {
      frontier: { relics: [], aliensDestroyed: 0, wormholeKey: true },
    });
    expect(failed.frontier.wormholeKey).toBe(false);
  });
});

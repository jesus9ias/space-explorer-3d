import { levelById } from '../content/levels';
import type { ModuleId } from '../content/types';
import { createNewSave, type LevelRecord, type Save } from './save';

const FIRST_LEVEL_ID = 1;

export type MissionEnding = 'COMPLETE' | 'FAILED' | 'ABORTED';

export interface CommittedItem {
  id: string;
  moduleId: ModuleId;
}

/** Level 1 is always open. Level N+1 opens when level N is completed (spec 7.1). */
export function isLevelUnlocked(save: Save, levelId: number): boolean {
  if (levelId === FIRST_LEVEL_ID) return true;
  return (save.levels[levelId - 1]?.completions ?? 0) > 0;
}

const EMPTY_RECORD: LevelRecord = { completions: 0, bestScore: 0, bestTime: 0, stars: 0 };

const withoutRepeats = <T>(values: readonly T[]): T[] => [...new Set(values)];

/**
 * Applies the end of a mission. Only a completed mission changes anything, and everything it
 * changes goes into one new save, so that a commit is never half-applied (spec 7.4).
 */
export function commitMission(
  save: Save,
  levelId: number,
  ending: MissionEnding,
  items: readonly CommittedItem[] = [],
): Save {
  if (ending !== 'COMPLETE') return save;

  const level = levelById(levelId);
  const record = save.levels[levelId] ?? EMPTY_RECORD;
  const minerals = { ...save.storage.minerals };
  // A completed mission always holds every required mineral.
  for (const mineral of level.minerals) {
    minerals[mineral.mineralKind] = (minerals[mineral.mineralKind] ?? 0) + 1;
  }

  return {
    ...save,
    tools: withoutRepeats([...save.tools, ...level.tools]),
    levels: { ...save.levels, [levelId]: { ...record, completions: record.completions + 1 } },
    storage: {
      minerals,
      modules: withoutRepeats([...save.storage.modules, ...items.map((item) => item.moduleId)]),
      itemsCollected: withoutRepeats([
        ...save.storage.itemsCollected,
        ...items.map((item) => item.id),
      ]),
    },
  };
}

/** Erases progress. Settings are not progress, and neither is having seen the intro. */
export function resetProgress(save: Save): Save {
  return {
    ...createNewSave({ language: save.settings.language, theme: save.settings.theme }),
    settings: save.settings,
    introSeen: save.introSeen,
  };
}

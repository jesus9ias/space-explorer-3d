import { createNewSave, type LevelRecord, type Save } from './save';

const FIRST_LEVEL_ID = 1;

export type MissionEnding = 'COMPLETE' | 'FAILED' | 'ABORTED';

/** Level 1 is always open. Level N+1 opens when level N is completed (spec 7.1). */
export function isLevelUnlocked(save: Save, levelId: number): boolean {
  if (levelId === FIRST_LEVEL_ID) return true;
  return (save.levels[levelId - 1]?.completions ?? 0) > 0;
}

const EMPTY_RECORD: LevelRecord = { completions: 0, bestScore: 0, bestTime: 0, stars: 0 };

/**
 * Applies the end of a mission. Only a completed mission changes anything (spec 7.4).
 * Stages 4 and 6 add cargo, score and achievements here, so that a commit stays one write.
 */
export function commitMission(save: Save, levelId: number, ending: MissionEnding): Save {
  if (ending !== 'COMPLETE') return save;
  const record = save.levels[levelId] ?? EMPTY_RECORD;
  return {
    ...save,
    levels: { ...save.levels, [levelId]: { ...record, completions: record.completions + 1 } },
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

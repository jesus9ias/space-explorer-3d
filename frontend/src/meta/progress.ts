import { levelById } from '../content/levels';
import { PLAYER_NAME_MAX } from '../content/scoring';
import type { ModuleId } from '../content/types';
import { achievementsEarned, unlockAchievements, type CompletedRun } from './achievements';
import { createNewSave, type LevelRecord, type Save } from './save';
import { recordRun, scoreBreakdown, starsFor } from './score';

const FIRST_LEVEL_ID = 1;

export type MissionEnding = 'COMPLETE' | 'FAILED' | 'ABORTED';

export interface FrontierCargo {
  relics: readonly string[];
  aliensDestroyed: number;
  /** The wormhole key in cargo (spec 18.8). */
  wormholeKey?: boolean;
}

export interface CommittedItem {
  id: string;
  moduleId: ModuleId;
}

export interface CommitOptions {
  /** What the score and the achievements read. With no run, the commit records neither. */
  run?: CompletedRun | undefined;
  /** meta has no clock, so the date comes from the caller. */
  date?: string;
  /** Region II: relics in cargo and aliens destroyed (spec 18.6, 18.11). */
  frontier?: FrontierCargo | undefined;
}

/** The game is complete once the wormhole key is in storage (spec 18.8, D-55). */
export function isGameComplete(save: Save): boolean {
  return save.frontier.wormholeKey;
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
  { run, date = '', frontier }: CommitOptions = {},
): Save {
  if (ending !== 'COMPLETE') return save;

  const level = levelById(levelId);
  const record = save.levels[levelId] ?? EMPTY_RECORD;
  const minerals = { ...save.storage.minerals };
  // A completed mission always holds every required mineral.
  for (const mineral of level.minerals) {
    minerals[mineral.mineralKind] = (minerals[mineral.mineralKind] ?? 0) + 1;
  }

  const committed: Save = {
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
    frontier: frontier
      ? {
          ...save.frontier,
          relics: withoutRepeats([...save.frontier.relics, ...frontier.relics]),
          aliensDestroyed: save.frontier.aliensDestroyed + frontier.aliensDestroyed,
          wormholeKey: save.frontier.wormholeKey || frontier.wormholeKey === true,
        }
      : save.frontier,
  };
  const after = run
    ? recordRun(committed, levelId, {
        score: scoreBreakdown(run.result).total,
        time: run.result.time,
        stars: starsFor(run.result),
        date,
      })
    : committed;
  return unlockAchievements(
    after,
    achievementsEarned({ before: save, after, levelId, items, run, frontier }),
    date,
  );
}

/** Keeps the name only if it is 1 to 16 characters without the spaces around it (spec 7.8). */
export function setPlayerName(save: Save, name: string): Save {
  const playerName = name.trim();
  if (playerName.length === 0 || playerName.length > PLAYER_NAME_MAX) return save;
  if (playerName === save.settings.playerName) return save;
  return { ...save, settings: { ...save.settings, playerName } };
}

/** Only Begin marks the intro as seen. Skipping it does not (spec 8). */
export function markIntroSeen(save: Save): Save {
  return save.introSeen ? save : { ...save, introSeen: true };
}

/** Saved when a transmission ends, by Continue, by its own time or by Skip (spec 18.12). */
export function markTransmissionSeen(save: Save, levelId: number): Save {
  const seen = save.frontier.transmissionsSeen;
  if (seen.includes(levelId)) return save;
  return { ...save, frontier: { ...save.frontier, transmissionsSeen: [...seen, levelId] } };
}

/** Erases progress. Settings are not progress, and neither is having seen the intro. */
export function resetProgress(save: Save): Save {
  return {
    ...createNewSave({ language: save.settings.language, theme: save.settings.theme }),
    settings: save.settings,
    introSeen: save.introSeen,
  };
}

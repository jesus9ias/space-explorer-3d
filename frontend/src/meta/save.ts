import type { Language } from '../content/language';
import type { QualityLevel } from '../content/quality';
import type { ModuleId, ToolId } from '../content/types';

export const SAVE_VERSION = 1;

export type Theme = 'light' | 'dark';
export type Quality = QualityLevel;

export interface Settings {
  language: Language;
  theme: Theme;
  playerName: string;
  quality: Quality;
  musicVolume: number;
  sfxVolume: number;
  reducedFlash: boolean;
}

export interface LevelRecord {
  completions: number;
  bestScore: number;
  bestTime: number;
  stars: number;
}

export interface TopRun {
  score: number;
  levelId: number;
  time: number;
  date: string;
  player: string;
}

/** Everything that survives a reload (spec 10.2). */
export interface Save {
  version: number;
  introSeen: boolean;
  settings: Settings;
  tools: ToolId[];
  levels: Record<number, LevelRecord>;
  storage: {
    minerals: Record<string, number>;
    modules: ModuleId[];
    itemsCollected: string[];
  };
  loadout: ModuleId[];
  topRuns: TopRun[];
  achievements: Record<string, string>;
  stats: { explosions: number };
}

export function createNewSave(defaults: { language: Language; theme: Theme }): Save {
  return {
    version: SAVE_VERSION,
    introSeen: false,
    settings: {
      language: defaults.language,
      theme: defaults.theme,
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
  };
}

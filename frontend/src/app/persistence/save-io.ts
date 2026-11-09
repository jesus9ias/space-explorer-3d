import '../../content/zod-setup';
import { z } from 'zod';
import { LANGUAGES } from '../../content/language';
import { LEVELS } from '../../content/levels';
import { SAVE_VERSION, type Save } from '../../meta/save';

export const SAVE_KEY = 'se3d_save';

const moduleId = z.enum([
  'fuel_tank_1',
  'fuel_tank_2',
  'battery_1',
  'battery_2',
  'laser_cap',
  'radar_array',
  'prospector',
  'hull_plating',
  'shield_1',
  'shield_2',
  'gyro',
  'shocks',
]);
const count = z.number().int().nonnegative();
const levelIds = new Set(LEVELS.map((level) => String(level.id)));

const levelRecord = z.object({
  completions: count,
  bestScore: z.number().nonnegative(),
  bestTime: z.number().nonnegative(),
  stars: z.number().int().min(0).max(3),
});

/** Each section is checked alone, so that one bad section does not lose the others (spec 10.2). */
const SECTIONS = {
  introSeen: z.boolean(),
  settings: z.object({
    language: z.enum(LANGUAGES),
    theme: z.enum(['light', 'dark']),
    playerName: z.string().min(1).max(16),
    quality: z.enum(['low', 'medium', 'high']),
    musicVolume: z.number().min(0).max(1),
    sfxVolume: z.number().min(0).max(1),
    reducedFlash: z.boolean(),
  }),
  tools: z.array(z.enum(['turbines', 'laser'])),
  levels: z
    .record(z.string(), levelRecord)
    .refine((levels) => Object.keys(levels).every((id) => levelIds.has(id))),
  storage: z.object({
    minerals: z.record(z.string(), count),
    modules: z.array(moduleId),
    itemsCollected: z.array(z.string()),
  }),
  loadout: z.array(moduleId),
  topRuns: z.array(
    z.object({
      score: z.number().nonnegative(),
      levelId: z
        .number()
        .int()
        .positive()
        .refine((id) => levelIds.has(String(id))),
      time: z.number().nonnegative(),
      date: z.string(),
      player: z.string().min(1).max(16),
    }),
  ),
  achievements: z.record(z.string(), z.string()),
  stats: z.object({ explosions: count }),
  frontier: z.object({
    relics: z.array(z.string()),
    wormholeKey: z.boolean(),
    aliensDestroyed: count,
    transmissionsSeen: z
      .array(z.number().int())
      .refine((ids) => ids.every((id) => levelIds.has(String(id)))),
  }),
};

type RawSave = Record<string, unknown>;

/** Ordered functions from each version to the next. Each has a test. */
export const MIGRATIONS: Record<number, (raw: RawSave) => RawSave> = {
  // Saves from before versioning have the same shape.
  0: (raw) => ({ ...raw, version: 1 }),
};

export interface ParsedSave {
  save: Save;
  warnings: string[];
}

function isRecord(value: unknown): value is RawSave {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseSave(text: string | null, defaults: Save): ParsedSave {
  if (text === null) return { save: defaults, warnings: [] };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { save: defaults, warnings: ['corrupt'] };
  }
  if (!isRecord(raw)) return { save: defaults, warnings: ['corrupt'] };

  let migrated = raw;
  let version = typeof migrated.version === 'number' ? migrated.version : 0;
  if (version > SAVE_VERSION) return { save: defaults, warnings: ['version'] };
  while (version < SAVE_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) return { save: defaults, warnings: ['version'] };
    migrated = migration(migrated);
    version += 1;
  }

  const save: RawSave = { ...defaults, version: SAVE_VERSION };
  const warnings: string[] = [];
  for (const [key, schema] of Object.entries(SECTIONS)) {
    if (migrated[key] === undefined) continue;
    const result = schema.safeParse(migrated[key]);
    if (result.success) save[key] = result.data;
    else warnings.push(key);
  }
  return { save: save as unknown as Save, warnings };
}

export function serializeSave(save: Save): string {
  return JSON.stringify(save);
}

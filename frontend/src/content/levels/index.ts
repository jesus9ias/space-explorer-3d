import type { LevelConfig, Region } from '../types';
import { BAKED_SITES } from './baked-sites';
import { LEVEL_DEFINITIONS } from './definitions';

export const LEVELS: LevelConfig[] = LEVEL_DEFINITIONS.map(
  ({ counts, mineralKind, itemPlacements, ...definition }) => {
    const baked = BAKED_SITES[definition.slug];
    if (!baked) throw new Error(`Level ${definition.slug} is not baked: run npm run bake`);
    return {
      ...definition,
      landingDir: baked.landingDir,
      minerals: baked.minerals.map((site, i) => ({
        id: `${definition.slug}-${i + 1}`,
        type: site.type,
        x: site.x,
        z: site.z,
        mineralKind,
      })),
      items: baked.items.map((site, i) => ({
        id: `${definition.slug}.${itemPlacements[i]!.moduleId}`,
        moduleId: itemPlacements[i]!.moduleId,
        type: itemPlacements[i]!.type,
        requires: itemPlacements[i]!.requires,
        x: site.x,
        z: site.z,
      })),
    };
  },
);

export function levelById(id: number): LevelConfig {
  const level = LEVELS.find((candidate) => candidate.id === id);
  if (!level) throw new Error(`Unknown level ${id}`);
  return level;
}

export function nextLevel(id: number): LevelConfig | null {
  return LEVELS.find((candidate) => candidate.id === id + 1) ?? null;
}

export const LAST_LEVEL_ID = LEVELS[LEVELS.length - 1]!.id;

/** Each region holds 12 planets (spec 18.1). */
export const REGION_SIZE = 12;

/** The ending of spec 8.1 follows the first completion of this level, the last of Region I. */
export const ENDING_LEVEL_ID = 12;

export const regionOf = (level: LevelConfig): Region => level.region ?? 1;

export function levelsOfRegion(region: Region): LevelConfig[] {
  return LEVELS.filter((level) => regionOf(level) === region);
}

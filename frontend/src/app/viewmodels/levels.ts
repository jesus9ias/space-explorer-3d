import { ACHIEVEMENT_RULES } from '../../content/achievements';
import { ENDING_LEVEL_ID, LEVELS, levelById, levelsOfRegion, regionOf } from '../../content/levels';
import type { LevelConfig, Region, ToolId } from '../../content/types';
import { WORLD_ICONS } from '../../content/worlds';
import type { GameConstants } from '../../core/constants';
import { applyLoadout } from '../../meta/loadout';
import { isLevelUnlocked } from '../../meta/progress';
import type { Save } from '../../meta/save';
import type {
  BriefingView,
  CampaignView,
  DossierView,
  LevelCardView,
  LevelHint,
  RegionTabView,
} from '../../ui/view-types';

const orNull = (value: number | undefined, round = false) => {
  if (!value) return null;
  return round ? Math.round(value) : value;
};

/** Whether a level still holds something. It never says what (spec 7.2). */
export function itemHint(save: Save, level: LevelConfig): LevelHint {
  const unclaimed = level.items.filter((item) => !save.storage.itemsCollected.includes(item.id));
  if (unclaimed.length === 0) return null;
  const newlyReachable = unclaimed.some(
    (item) =>
      item.requires.length > 0 &&
      item.requires.every((tool) => save.tools.includes(tool) && !level.tools.includes(tool)),
  );
  return newlyReachable ? 'new-tool' : 'item';
}

const isCompleted = (save: Save, levelId: number) => (save.levels[levelId]?.completions ?? 0) > 0;

/** The first unlocked planet with no completion, or null once all are complete. */
function nextLevelId(save: Save, levels: readonly LevelConfig[] = LEVELS): number | null {
  const next = levels.find(
    (level) => isLevelUnlocked(save, level.id) && !isCompleted(save, level.id),
  );
  return next?.id ?? null;
}

/** The region of the current card, or Region II once every card is complete (spec 18.2). */
export function defaultRegion(save: Save): Region {
  const next = nextLevelId(save);
  return next === null ? 2 : regionOf(levelById(next));
}

/** No tabs until the first completion of level 12 (spec 18.2). */
export function regionTabs(save: Save, selected: Region): RegionTabView[] | null {
  if (!isCompleted(save, ENDING_LEVEL_ID)) return null;
  return ([1, 2] as const).map((region) => ({ region, selected: region === selected }));
}

export function campaignView(save: Save, region: Region = 1): CampaignView {
  const levels = levelsOfRegion(region);
  const next = nextLevelId(save, levels);
  return {
    done: levels.filter((level) => isCompleted(save, level.id)).length,
    total: levels.length,
    stars: levels.reduce((sum, level) => sum + (save.levels[level.id]?.stars ?? 0), 0),
    maxStars: levels.length * ACHIEVEMENT_RULES.MAX_STARS,
    nextLevelId: next,
    ...(region === 2 && { game: save.frontier.wormholeKey ? 'complete' : 'warlord' }),
    route: levels.map((level) => ({
      levelId: level.id,
      name: level.name,
      state: isCompleted(save, level.id) ? 'done' : level.id === next ? 'current' : 'upcoming',
    })),
  };
}

export function levelCards(save: Save, region: Region = 1): LevelCardView[] {
  const next = nextLevelId(save);
  return levelsOfRegion(region).map((level) => {
    const record = save.levels[level.id];
    const locked = !isLevelUnlocked(save, level.id);
    return {
      levelId: level.id,
      icon: WORLD_ICONS[level.worldType],
      worldType: level.worldType,
      current: level.id === next,
      designation: level.designation,
      name: level.name,
      distanceLy: level.distanceLy,
      gravity: level.gravity,
      locked,
      stars: record?.stars ?? 0,
      bestScore: orNull(record?.bestScore),
      bestTime: orNull(record?.bestTime, true),
      hint: locked ? null : itemHint(save, level),
    };
  });
}

export function dossierView(save: Save, levelId: number): DossierView {
  const level = levelById(levelId);
  const record = save.levels[levelId];
  const locked = !isLevelUnlocked(save, levelId);
  const kind = level.minerals[0]?.mineralKind;
  return {
    slug: level.slug,
    icon: WORLD_ICONS[level.worldType],
    worldType: level.worldType,
    designation: level.designation,
    name: level.name,
    distanceLy: level.distanceLy,
    massEarths: level.massEarths,
    gravity: level.gravity,
    locked,
    results:
      !locked && record
        ? {
            completions: record.completions,
            stars: record.stars,
            bestScore: orNull(record.bestScore),
            bestTime: orNull(record.bestTime, true),
            mineralsFound: kind ? (save.storage.minerals[kind] ?? 0) : 0,
            itemsFound: level.items.filter((item) => save.storage.itemsCollected.includes(item.id))
              .length,
            itemsTotal: level.items.length,
          }
        : null,
  };
}

export function briefingView(
  level: LevelConfig,
  unlockedTools: readonly ToolId[],
  constants: GameConstants,
): BriefingView {
  const params = applyLoadout(level, [], unlockedTools, constants);
  const count = (type: string) => level.minerals.filter((site) => site.type === type).length;
  return {
    levelId: level.id,
    name: level.name,
    minerals: {
      surface: count('surface'),
      underwater: count('underwater'),
      buried: count('buried'),
      ...(count('carried') > 0 && { carried: count('carried') }),
    },
    fuel: params.fuel,
    battery: params.tools.includes('turbines') ? params.battery : null,
    laser: params.tools.includes('laser') ? params.laser : null,
    hp: params.hp,
  };
}

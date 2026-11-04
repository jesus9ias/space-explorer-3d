import { LEVELS, levelById } from '../../content/levels';
import type { LevelConfig, ToolId } from '../../content/types';
import { WORLD_ICONS } from '../../content/worlds';
import type { GameConstants } from '../../core/constants';
import { applyLoadout } from '../../meta/loadout';
import { isLevelUnlocked } from '../../meta/progress';
import type { Save } from '../../meta/save';
import type { BriefingView, DossierView, LevelCardView } from '../../ui/view-types';

const orNull = (value: number | undefined, round = false) => {
  if (!value) return null;
  return round ? Math.round(value) : value;
};

export function levelCards(save: Save): LevelCardView[] {
  return LEVELS.map((level) => {
    const record = save.levels[level.id];
    return {
      levelId: level.id,
      icon: WORLD_ICONS[level.worldType],
      designation: level.designation,
      name: level.name,
      distanceLy: level.distanceLy,
      gravity: level.gravity,
      locked: !isLevelUnlocked(save, level.id),
      stars: record?.stars ?? 0,
      bestScore: orNull(record?.bestScore),
      bestTime: orNull(record?.bestTime, true),
    };
  });
}

export function dossierView(save: Save, levelId: number): DossierView {
  const level = levelById(levelId);
  const record = save.levels[levelId];
  const locked = !isLevelUnlocked(save, levelId);
  return {
    slug: level.slug,
    icon: WORLD_ICONS[level.worldType],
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
    },
    fuel: params.fuel,
    battery: params.tools.includes('turbines') ? params.battery : null,
    laser: params.tools.includes('laser') ? params.laser : null,
    hp: params.hp,
  };
}

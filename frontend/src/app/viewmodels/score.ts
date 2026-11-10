import { ACHIEVEMENTS, ACHIEVEMENT_TIERS } from '../../content/achievements';
import { LEVELS, levelById } from '../../content/levels';
import type { MineralKind } from '../../content/types';
import { newAchievements } from '../../meta/achievements';
import type { CommittedItem } from '../../meta/progress';
import type { Save } from '../../meta/save';
import { campaignTotal, scoreBreakdown, starsFor, type RunResult } from '../../meta/score';
import type { AchievementsView, CompleteSummaryView, LeaderboardView } from '../../ui/view-types';

/** The result screen of a completed mission, from the saves on either side of its commit. */
export function completeSummaryView(
  before: Save,
  after: Save,
  levelId: number,
  items: readonly CommittedItem[],
  run: RunResult,
): CompleteSummaryView {
  const score = scoreBreakdown(run);
  const stars = starsFor(run);
  const previous = before.levels[levelId];
  const rank = after.topRuns.findIndex((entry) => !before.topRuns.includes(entry));

  return {
    rows: [
      { key: 'base', value: 0, points: score.base },
      { key: 'minerals', value: run.requiredMinerals, points: score.minerals },
      { key: 'items', value: run.itemsInCargo, points: score.items },
      { key: 'fuel', value: Math.round(run.fuelLeftPercent), points: score.fuel },
      { key: 'hp', value: run.hpLeft, points: score.hp },
      { key: 'time', value: Math.round(Math.max(0, run.parTime - run.time)), points: score.time },
      // Region II's rows, only when the run has them (spec 18.11).
      ...(score.aliens === undefined
        ? []
        : [{ key: 'aliens' as const, value: run.aliensDestroyed ?? 0, points: score.aliens }]),
      ...(score.key === undefined
        ? []
        : [{ key: 'key' as const, value: run.wormholeKey ? 1 : 0, points: score.key }]),
    ],
    total: score.total,
    stars,
    records: {
      score: score.total > (previous?.bestScore ?? 0),
      time: !previous?.bestTime || run.time < previous.bestTime,
      stars: stars > (previous?.stars ?? 0),
      topRank: rank === -1 ? null : rank + 1,
    },
    minerals: Object.entries(after.storage.minerals)
      .map(([kind, count]) => ({
        kind: kind as MineralKind,
        amount: count - (before.storage.minerals[kind] ?? 0),
      }))
      .filter((mineral) => mineral.amount > 0),
    modules: items
      .map((item) => item.moduleId)
      .filter((id) => !before.storage.modules.includes(id)),
    achievements: newAchievements(before, after),
    tools: after.tools.filter((tool) => !before.tools.includes(tool)),
  };
}

export function leaderboardView(save: Save): LeaderboardView {
  return {
    levels: LEVELS.flatMap((level) => {
      const record = save.levels[level.id];
      if (!record?.completions) return [];
      return [
        {
          slug: level.slug,
          planet: level.name,
          bestScore: record.bestScore,
          bestTime: Math.round(record.bestTime),
          stars: record.stars,
        },
      ];
    }),
    topRuns: save.topRuns.map((run, index) => ({
      rank: index + 1,
      score: run.score,
      planet: levelById(run.levelId).name,
      time: Math.round(run.time),
      date: run.date,
      player: run.player,
    })),
    campaignTotal: campaignTotal(save),
  };
}

export function achievementsView(save: Save): AchievementsView {
  const items = ACHIEVEMENTS.map(({ id, hidden }) => {
    const date = save.achievements[id] ?? null;
    return { id, concealed: hidden && date === null, date };
  });
  return {
    earned: items.filter((item) => item.date !== null).length,
    total: items.length,
    items,
    tiers: ACHIEVEMENT_TIERS.map((tier) => {
      const ofTier = ACHIEVEMENTS.filter((achievement) => achievement.tier === tier);
      return {
        tier,
        earned: ofTier.filter(({ id }) => save.achievements[id] !== undefined).length,
        total: ofTier.length,
      };
    }),
  };
}

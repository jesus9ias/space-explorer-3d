// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { levelById } from '../../../content/levels';
import type { ModuleId } from '../../../content/types';
import { createNewSave, type Save } from '../../../meta/save';
import { campaignView, defaultRegion, levelCards, regionTabs } from '../levels';
import { loadoutView } from '../storage';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

const completedUpTo = (lastId: number, stars = 0): Save => ({
  ...fresh(),
  levels: Object.fromEntries(
    Array.from({ length: lastId }, (_, i) => [
      i + 1,
      { completions: 1, bestScore: 1000, bestTime: 100, stars },
    ]),
  ),
});

const SIX: ModuleId[] = [
  'fuel_tank_1',
  'fuel_tank_2',
  'hull_plating',
  'gyro',
  'shocks',
  'shield_1',
];

describe('T-VM: region tabs (spec 18.2)', () => {
  it('has no tabs before level 12 is first completed', () => {
    expect(regionTabs(completedUpTo(11), 1)).toBe(null);
  });

  it('has two tabs after that, with the chosen one selected', () => {
    expect(regionTabs(completedUpTo(12), 2)).toEqual([
      { region: 1, selected: false },
      { region: 2, selected: true },
    ]);
  });

  it('opens on the region of the current card', () => {
    expect(defaultRegion(fresh())).toBe(1);
    expect(defaultRegion(completedUpTo(11))).toBe(1);
    expect(defaultRegion(completedUpTo(14))).toBe(2);
  });

  it('opens on Region II when every card is complete', () => {
    expect(defaultRegion(completedUpTo(24))).toBe(2);
  });
});

describe('T-VM: campaign and cards of a region (spec 18.2)', () => {
  it('shows the 12 cards of the chosen region', () => {
    expect(levelCards(completedUpTo(14), 2).map((card) => card.levelId)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 13),
    );
    expect(levelCards(completedUpTo(14)).map((card) => card.levelId)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1),
    );
  });

  it('counts the planets and stars of the chosen region only', () => {
    expect(campaignView(completedUpTo(14, 3), 2)).toMatchObject({
      done: 2,
      total: 12,
      stars: 6,
      maxStars: 36,
      nextLevelId: 15,
    });
    expect(campaignView(completedUpTo(14, 3), 1)).toMatchObject({
      done: 12,
      stars: 36,
      nextLevelId: null,
    });
  });

  it('marks the current card in Region II', () => {
    const cards = levelCards(completedUpTo(14), 2);
    expect(cards.filter((card) => card.current).map((card) => card.levelId)).toEqual([15]);
  });

  it('says the state of the game in Region II only', () => {
    expect(campaignView(completedUpTo(14), 1).game).toBeUndefined();
    expect(campaignView(completedUpTo(14), 2).game).toBe('warlord');
    const done = completedUpTo(24);
    const withKey = { ...done, frontier: { ...done.frontier, wormholeKey: true } };
    expect(campaignView(withKey, 2).game).toBe('complete');
  });
});

describe('T-VM: loadout slots by region (spec 18.1)', () => {
  const owning = (save: Save): Save => ({
    ...save,
    storage: { ...save.storage, modules: SIX },
  });

  it('offers 5 slots on a Region II level', () => {
    const view = loadoutView(owning(completedUpTo(12)), levelById(13), SIX.slice(0, 4));
    expect(view).toMatchObject({ slots: 5, used: 4 });
    expect(view.modules.every((module) => module.canToggle)).toBe(true);
  });

  it('uses only the first 3 equipped modules on a Region I level', () => {
    const view = loadoutView(owning(fresh()), levelById(4), SIX.slice(0, 5));
    expect(view).toMatchObject({ slots: 3, used: 3 });
    expect(view.modules.filter((module) => module.equipped).map((module) => module.id)).toEqual(
      SIX.slice(0, 3),
    );
  });
});

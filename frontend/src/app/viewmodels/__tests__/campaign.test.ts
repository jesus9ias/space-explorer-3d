// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../../content/levels';
import { createNewSave, type Save } from '../../../meta/save';
import { campaignView, dossierView, levelCards } from '../levels';
import { achievementsView } from '../score';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

const completed = (save: Save, ...stars: number[]): Save => ({
  ...save,
  levels: Object.fromEntries(
    stars.map((count, i) => [
      i + 1,
      { completions: 1, bestScore: 1000, bestTime: 100, stars: count },
    ]),
  ),
});

describe('T-VM: campaignView', () => {
  it('starts with nothing done and the first planet next', () => {
    expect(campaignView(fresh())).toMatchObject({
      done: 0,
      total: 12,
      stars: 0,
      maxStars: 36,
      nextLevelId: 1,
    });
  });

  it('counts completed planets and stars', () => {
    expect(campaignView(completed(fresh(), 3, 2))).toMatchObject({
      done: 2,
      stars: 5,
      nextLevelId: 3,
    });
  });

  it('names every planet on the route, in order, with its state', () => {
    const { route } = campaignView(completed(fresh(), 3));
    expect(route.map((step) => step.name)).toEqual(
      LEVELS.filter((level) => level.region === 1).map((level) => level.name),
    );
    expect(route.slice(0, 3).map((step) => step.state)).toEqual(['done', 'current', 'upcoming']);
  });

  it('has nothing next when the whole campaign is complete', () => {
    const view = campaignView(completed(fresh(), ...LEVELS.map(() => 3)));
    expect(view).toMatchObject({ done: 12, stars: 36, nextLevelId: null });
    expect(view.route.every((step) => step.state === 'done')).toBe(true);
  });
});

describe('T-VM: level cards for the new look', () => {
  it('carries the world of each planet', () => {
    expect(levelCards(fresh())[2]?.worldType).toBe('frozen');
    expect(dossierView(fresh(), 5).worldType).toBe('volcanic');
  });

  it('marks only the next planet as current', () => {
    const cards = levelCards(completed(fresh(), 3));
    expect(cards.filter((card) => card.current).map((card) => card.levelId)).toEqual([2]);
  });

  it('marks none as current once all are complete', () => {
    const cards = levelCards(completed(fresh(), ...LEVELS.map(() => 3)));
    expect(cards.some((card) => card.current)).toBe(false);
  });
});

describe('T-VM: achievementsView by tier', () => {
  it('counts what is earned of each tier', () => {
    const save = {
      ...fresh(),
      achievements: { first_steps: '2026-11-04', feather: '2026-11-04', all_stars: '2026-11-05' },
    };
    expect(achievementsView(save).tiers).toEqual([
      { tier: 'bronze', earned: 1, total: 9 },
      { tier: 'silver', earned: 1, total: 10 },
      { tier: 'gold', earned: 1, total: 8 },
    ]);
  });
});

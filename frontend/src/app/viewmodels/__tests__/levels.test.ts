// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LEVELS, levelById } from '../../../content/levels';
import { CONSTANTS } from '../../../core/constants';
import { commitMission } from '../../../meta/progress';
import { createNewSave } from '../../../meta/save';
import { briefingView, dossierView, levelCards } from '../levels';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

describe('T-VM: levelCards', () => {
  it('has one card per level, in order', () => {
    // Region I's cards: one region shows at a time (spec 18.2).
    expect(levelCards(fresh()).map((card) => card.name)).toEqual(
      LEVELS.filter((level) => level.region === 1).map((level) => level.name),
    );
  });

  it('shows the identity of the planet', () => {
    expect(levelCards(fresh())[2]).toMatchObject({
      levelId: 3,
      icon: '❄️',
      designation: 'QN-04f',
      name: 'Glacius',
      distanceLy: 15.3,
      gravity: 1.3,
    });
  });

  it('marks locked levels', () => {
    const cards = levelCards(fresh());
    expect(cards[0]?.locked).toBe(false);
    expect(cards[1]?.locked).toBe(true);
  });

  it('opens the next level after a completion', () => {
    expect(levelCards(commitMission(fresh(), 1, 'COMPLETE'))[1]?.locked).toBe(false);
  });

  it('shows best results, and nothing before there are any', () => {
    expect(levelCards(fresh())[0]).toMatchObject({ stars: 0, bestScore: null, bestTime: null });
    const save = {
      ...fresh(),
      levels: { 1: { completions: 2, bestScore: 2450, bestTime: 150.4, stars: 2 } },
    };
    expect(levelCards(save)[0]).toMatchObject({ stars: 2, bestScore: 2450, bestTime: 150 });
  });
});

describe('T-VM: dossierView', () => {
  it('shows the same data for locked and unlocked levels', () => {
    expect(dossierView(fresh(), 5)).toMatchObject({
      slug: 'caldera',
      icon: '🌋',
      designation: 'ZT-61k',
      name: 'Caldera',
      distanceLy: 27.4,
      massEarths: 1.2,
      gravity: 1.1,
      locked: true,
      results: null,
    });
  });

  it('shows found things and best results only when unlocked', () => {
    const save = {
      ...fresh(),
      levels: { 1: { completions: 2, bestScore: 2450, bestTime: 150.4, stars: 2 } },
    };
    expect(dossierView(save, 1)).toMatchObject({
      locked: false,
      results: { stars: 2, bestScore: 2450, bestTime: 150, completions: 2 },
    });
  });
});

describe('T-VM: briefingView', () => {
  it('shows the planet, its required minerals by type and the resources', () => {
    expect(briefingView(levelById(3), [], CONSTANTS)).toEqual({
      levelId: 3,
      name: 'Glacius',
      minerals: { surface: 3, underwater: 1, buried: 1 },
      fuel: 130,
      battery: 100,
      laser: 6,
      hp: 3,
    });
  });

  it('hides tools the mission does not have', () => {
    expect(briefingView(levelById(1), [], CONSTANTS)).toMatchObject({
      battery: null,
      laser: null,
    });
  });

  it('shows the charge of an unlocked tool', () => {
    expect(briefingView(levelById(1), ['laser', 'turbines'], CONSTANTS)).toMatchObject({
      battery: 60,
      laser: 6,
    });
  });
});

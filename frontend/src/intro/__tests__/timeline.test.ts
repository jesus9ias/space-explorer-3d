// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { INTRO_PARAGRAPH_COUNT, INTRO_SCENES } from '../../content/intro';
import { activeSceneKey, cityWindows, enterDirection, makeStars } from '../timeline';

describe('T-INTRO: scene selection by paragraph', () => {
  it('shows the cosmos on the start screen', () => {
    expect(activeSceneKey(null)).toBe('space');
  });

  it.each([
    [0, 'city'],
    [1, 'city'],
    [2, 'departure'],
    [3, 'departure'],
    [4, 'approach'],
    [5, 'approach'],
  ])('paragraph index %i is in the scene %s', (paragraph, scene) => {
    expect(activeSceneKey(paragraph)).toBe(scene);
  });

  it('has the timeline of spec 8, in order', () => {
    expect(INTRO_SCENES.map((scene) => scene.key)).toEqual([
      'space',
      'city',
      'departure',
      'approach',
    ]);
    expect(INTRO_PARAGRAPH_COUNT).toBe(6);
  });
});

describe('T-INTRO: paragraph entrances', () => {
  it('cycles bottom, right, center, top, left', () => {
    expect([0, 1, 2, 3, 4, 5].map(enterDirection)).toEqual([
      'from-bottom',
      'from-right',
      'from-center',
      'from-top',
      'from-left',
      'from-bottom',
    ]);
  });
});

describe('T-INTRO: stars', () => {
  it('are the same on every render', () => {
    expect(makeStars(60, 2)).toEqual(makeStars(60, 2));
  });

  it('differ between skies', () => {
    expect(makeStars(60, 2)).not.toEqual(makeStars(60, 5));
  });

  it('stay inside the picture, in both layers', () => {
    const stars = makeStars(200);
    expect(stars).toHaveLength(200);
    for (const star of stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(100);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThan(100);
    }
    expect(new Set(stars.map((star) => star.layer))).toEqual(new Set([0, 1]));
  });

  it('show no lattice: their x positions do not repeat a step', () => {
    const steps = makeStars(60)
      .map((star) => star.x)
      .slice(1)
      .map((x, i) => Math.round(x - makeStars(60)[i]!.x));
    expect(new Set(steps).size).toBeGreaterThan(20);
  });
});

describe('T-INTRO: city windows', () => {
  const building = { x: 12, w: 7, h: 40 };

  it('are the same on every render', () => {
    expect(cityWindows(building, 3)).toEqual(cityWindows(building, 3));
  });

  it('vary per building, and some of them go dark', () => {
    const counts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => cityWindows(building, i).length);
    expect(new Set(counts).size).toBeGreaterThan(1);
    const all = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => cityWindows(building, i));
    expect(all.some((window) => window.dim)).toBe(true);
    expect(all.some((window) => !window.dim)).toBe(true);
  });

  it('always light a building with at least two windows', () => {
    for (let i = 0; i < 20; i++) {
      expect(cityWindows({ x: 0, w: 3, h: 12 }, i).length).toBeGreaterThanOrEqual(2);
    }
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { LEVELS, levelById, nextLevel } from '../levels';
import { WORLD_ICONS } from '../worlds';
import { levelSchema } from '../schema';

const TABLE = [
  ['Verdania', 'XR-12d', 'verdant', 4.2, 0.5, [2, 0, 0], [], 'water', 2, 60, 0, 0, [30, 25, 1]],
  ['Ferrum', 'HX-88b', 'volcanic', 8.7, 0.9, [3, 0, 0], [], 'lava', 4, 85, 0, 0, [33, 30, 2]],
  [
    'Glacius',
    'QN-04f',
    'frozen',
    15.3,
    1.3,
    [3, 1, 1],
    ['turbines', 'laser'],
    'water',
    6,
    130,
    100,
    6,
    [35, 32, 2],
  ],
  ['Aridus', 'VX-27c', 'desert', 21.0, 1.0, [3, 0, 0], [], 'none', 9, 90, 0, 0, [38, 36, 3]],
  ['Caldera', 'ZT-61k', 'volcanic', 27.4, 1.1, [3, 0, 0], [], 'lava', 5, 85, 0, 0, [40, 40, 3]],
  [
    'Maris',
    'NR-15h',
    'oceanic',
    33.8,
    0.8,
    [2, 2, 0],
    ['turbines'],
    'water',
    4,
    80,
    150,
    0,
    [42, 42, 4],
  ],
  ['Cavus', 'KY-33e', 'barren', 41.2, 1.2, [3, 0, 1], ['laser'], 'none', 0, 105, 0, 6, [44, 45, 4]],
  [
    'Toxina',
    'PL-70g',
    'toxic',
    48.6,
    1.0,
    [3, 1, 0],
    ['turbines'],
    'acid',
    5,
    90,
    100,
    0,
    [46, 48, 5],
  ],
  [
    'Crystalis',
    'SD-09j',
    'crystalline',
    55.1,
    1.3,
    [2, 1, 1],
    ['turbines', 'laser'],
    'water',
    6,
    135,
    100,
    6,
    [48, 50, 5],
  ],
  ['Procella', 'TV-42c', 'storm', 63.7, 1.5, [4, 0, 0], [], 'none', 14, 120, 0, 0, [50, 52, 6]],
  [
    'Ferrox',
    'MB-56b',
    'metallic',
    72.3,
    1.3,
    [2, 2, 1],
    ['turbines', 'laser'],
    'water',
    6,
    100,
    130,
    6,
    [52, 55, 7],
  ],
  [
    'Terminus',
    'WQ-19m',
    'frozen',
    88.9,
    1.6,
    [2, 2, 2],
    ['turbines', 'laser'],
    'water',
    9,
    165,
    140,
    9,
    [55, 60, 8],
  ],
] as const;

describe('T-CON: the 12 planets of spec 6.2', () => {
  it('has 24 levels in order, with ids from 1 (spec 18)', () => {
    expect(LEVELS.map((level) => level.id)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  });

  it.each(TABLE.map((row, i) => [row[0], i, row] as const))(
    '%s matches the table',
    (_n, i, row) => {
      const [
        name,
        code,
        world,
        distance,
        gravity,
        minerals,
        tools,
        liquid,
        wind,
        fuel,
        battery,
        laser,
        orbit,
      ] = row;
      const level = LEVELS[i]!;
      const count = (type: string) => level.minerals.filter((site) => site.type === type).length;
      expect(level).toMatchObject({
        name,
        designation: code,
        worldType: world,
        distanceLy: distance,
        gravity,
        liquid,
        wind,
        fuel,
        battery,
        laser,
        orbit: { duration: orbit[0], asteroids: orbit[1], pirates: orbit[2] },
      });
      expect([...level.tools].sort()).toEqual([...tools].sort());
      expect([count('surface'), count('underwater'), count('buried')]).toEqual([...minerals]);
    },
  );

  it('gives each planet its own mineral kind', () => {
    const kinds = LEVELS.map((level) => {
      const own = new Set(level.minerals.map((site) => site.mineralKind));
      expect(own.size).toBe(1);
      return [...own][0];
    });
    expect(new Set(kinds).size).toBe(24);
  });

  it('gives every mineral a unique id', () => {
    const ids = LEVELS.flatMap((level) => level.minerals.map((site) => site.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses the music of spec 9.4', () => {
    expect(LEVELS.map((level) => level.music)).toEqual([
      'discovery',
      'heat',
      'ice',
      'dust',
      'heat',
      'discovery',
      'dust',
      'hazard',
      'wonder',
      'storm',
      'hazard',
      'ice',
      // Region II, spec 18.11
      'frontier',
      'siege',
      'storm',
      'frontier',
      'siege',
      'storm',
      'frontier',
      'siege',
      'storm',
      'storm',
      'siege',
      'siege',
    ]);
  });

  it('keeps generated values inside the ranges of spec 6.2', () => {
    for (const level of LEVELS) {
      expect(level.radius).toBeGreaterThanOrEqual(800);
      expect(level.radius).toBeLessThanOrEqual(1200);
      expect(level.amp).toBeGreaterThanOrEqual(35);
      expect(level.amp).toBeLessThanOrEqual(60);
      expect(level.freq).toBeGreaterThanOrEqual(1);
      expect(level.freq).toBeLessThanOrEqual(2.5);
      expect(level.seaLevel).toBeGreaterThanOrEqual(-0.25);
      expect(level.seaLevel).toBeLessThanOrEqual(0.12);
    }
  });

  it('every level has an icon for its world', () => {
    for (const level of LEVELS) expect(WORLD_ICONS[level.worldType]).toBeTruthy();
  });
});

describe('T-CON: level schema', () => {
  it('accepts every level', () => {
    for (const level of LEVELS) expect(levelSchema.safeParse(level).success).toBe(true);
  });

  it('rejects a level with a wrong color', () => {
    expect(levelSchema.safeParse({ ...LEVELS[0], atmosphere: 'blue' }).success).toBe(false);
  });

  it('rejects a level with an unknown liquid', () => {
    expect(levelSchema.safeParse({ ...LEVELS[0], liquid: 'tea' }).success).toBe(false);
  });

  it('rejects a level with no minerals', () => {
    expect(levelSchema.safeParse({ ...LEVELS[0], minerals: [] }).success).toBe(false);
  });
});

describe('T-CON: helpers', () => {
  it('finds a level by id', () => {
    expect(levelById(3).name).toBe('Glacius');
  });

  it('fails clearly on an unknown id', () => {
    expect(() => levelById(99)).toThrow(/99/);
  });

  it('gives the next level, and none after the last', () => {
    expect(nextLevel(3)?.id).toBe(4);
    expect(nextLevel(12)?.id).toBe(13);
    expect(nextLevel(24)).toBe(null);
  });
});

describe('T-I18N: lore', () => {
  type Lore = Record<string, { p1: string; p2: string; p3: string }>;
  const lore = (catalog: unknown) => (catalog as { planet: { info: Lore } }).planet.info;

  it.each([
    ['en', en],
    ['es', es],
  ])('has three paragraphs for every planet in %s', (_language, catalog) => {
    for (const { slug } of LEVELS) {
      const entry = lore(catalog)[slug]!;
      expect(entry.p1.length).toBeGreaterThan(40);
      expect(entry.p2.length).toBeGreaterThan(40);
      expect(entry.p3.length).toBeGreaterThan(40);
    }
  });
});

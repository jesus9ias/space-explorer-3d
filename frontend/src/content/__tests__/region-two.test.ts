// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { ENDING_LEVEL_ID, LEVELS, levelsOfRegion, REGION_SIZE } from '../levels';
import { mineralByKind, MINERALS } from '../minerals';
import { LOADOUT_SLOTS, LOADOUT_SLOTS_BY_REGION } from '../modules';

/** Spec 18.9: name, code, world, distance, gravity, S/U/B, liquid, wind, orbit, site range, kind. */
const TABLE = [
  [
    'Umbra',
    'XG-01a',
    'barren',
    104.5,
    1.3,
    [2, 0, 1],
    'none',
    3,
    [56, 55, 6],
    [100, 240],
    'umbrite',
  ],
  [
    'Pyra',
    'XG-07c',
    'volcanic',
    118.2,
    1.4,
    [3, 0, 0],
    'lava',
    6,
    [57, 58, 6],
    [105, 250],
    'pyrrhite',
  ],
  [
    'Nimbara',
    'XG-12f',
    'storm',
    131.0,
    1.4,
    [2, 0, 1],
    'none',
    10,
    [58, 60, 6],
    [110, 255],
    'nimbite',
  ],
  [
    'Thalassa',
    'XG-18b',
    'oceanic',
    146.4,
    1.3,
    [1, 2, 0],
    'water',
    7,
    [59, 60, 7],
    [110, 260],
    'thalassite',
  ],
  [
    'Vitriola',
    'XG-23d',
    'toxic',
    159.7,
    1.5,
    [2, 1, 1],
    'acid',
    6,
    [60, 62, 7],
    [115, 265],
    'vitriolite',
  ],
  [
    'Fulgora',
    'XG-29k',
    'storm',
    173.3,
    1.6,
    [3, 0, 0],
    'none',
    12,
    [61, 64, 7],
    [120, 275],
    'fulgurite',
  ],
  [
    'Glaciem',
    'XG-34e',
    'frozen',
    188.6,
    1.7,
    [2, 1, 1],
    'water',
    9,
    [62, 65, 7],
    [120, 280],
    'glaciemite',
  ],
  [
    'Spectra',
    'XG-41h',
    'crystalline',
    202.1,
    1.7,
    [2, 1, 1],
    'water',
    7,
    [63, 66, 8],
    [125, 290],
    'spectrite',
  ],
  [
    'Tempestas',
    'XG-47m',
    'storm',
    219.8,
    1.8,
    [2, 0, 1],
    'none',
    15,
    [64, 68, 8],
    [130, 300],
    'tempestite',
  ],
  [
    'Scoria',
    'XG-52j',
    'volcanic',
    236.0,
    1.9,
    [2, 0, 1],
    'lava',
    8,
    [66, 70, 8],
    [130, 305],
    'scorite',
  ],
  [
    'Mordrax',
    'XG-58p',
    'metallic',
    251.4,
    1.9,
    [2, 1, 1],
    'acid',
    10,
    [68, 72, 8],
    [135, 310],
    'mordraxite',
  ],
  [
    'Xaugora',
    'XG-66x',
    'metallic',
    270.9,
    2.0,
    [2, 1, 1],
    'water',
    11,
    [70, 75, 8],
    [140, 320],
    'xaugorite',
  ],
] as const;

const REGION_TWO_COLORS: Record<string, string> = {
  umbrite: '#6A4CFF',
  pyrrhite: '#FF8A1F',
  nimbite: '#C3CCDA',
  thalassite: '#6FFFD2',
  vitriolite: '#B05CFF',
  fulgurite: '#FFF27A',
  glaciemite: '#3FC8E8',
  spectrite: '#D2B4FF',
  tempestite: '#FF7F6B',
  scorite: '#B8733A',
  mordraxite: '#3A9C9C',
  xaugorite: '#39FF14',
};

describe('T-CON: regions (spec 18.1)', () => {
  it('puts levels 1 to 12 in Region I and 13 to 24 in Region II', () => {
    for (const level of LEVELS) expect(level.region).toBe(level.id <= 12 ? 1 : 2);
  });

  it('gives each region its 12 levels in order', () => {
    expect(REGION_SIZE).toBe(12);
    expect(levelsOfRegion(1).map((level) => level.id)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1),
    );
    expect(levelsOfRegion(2).map((level) => level.id)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 13),
    );
  });

  it('keeps the ending on level 12', () => {
    expect(ENDING_LEVEL_ID).toBe(12);
  });

  it('has 3 loadout slots in Region I and 5 in Region II', () => {
    expect(LOADOUT_SLOTS_BY_REGION).toEqual({ 1: 3, 2: 5 });
    expect(LOADOUT_SLOTS).toBe(LOADOUT_SLOTS_BY_REGION[1]);
  });
});

describe('T-CON: the 12 planets of spec 18.9', () => {
  it.each(TABLE.map((row, i) => [row[0], i, row] as const))(
    '%s matches the table',
    (_n, i, row) => {
      const [name, code, world, distance, gravity, minerals, liquid, wind, orbit, range, kind] =
        row;
      const level = levelsOfRegion(2)[i]!;
      const count = (type: string) => level.minerals.filter((site) => site.type === type).length;
      expect(level).toMatchObject({
        id: 13 + i,
        name,
        designation: code,
        worldType: world,
        distanceLy: distance,
        gravity,
        liquid,
        wind,
        orbit: { duration: orbit[0], asteroids: orbit[1], pirates: orbit[2] },
        siteRange: [...range],
      });
      expect([...level.tools].sort()).toEqual(['laser', 'turbines']);
      expect([count('surface'), count('underwater'), count('buried')]).toEqual([...minerals]);
      expect(level.minerals.every((site) => site.mineralKind === kind)).toBe(true);
    },
  );

  it('places every site within its level range (spec 18.3)', () => {
    for (const level of levelsOfRegion(2)) {
      const [nearest, farthest] = level.siteRange;
      for (const site of [...level.minerals, ...level.items]) {
        const distance = Math.hypot(site.x, site.z);
        expect(distance).toBeGreaterThanOrEqual(nearest);
        expect(distance).toBeLessThanOrEqual(farthest);
      }
    }
  });

  it('gives Region II more fuel than Region I, on average (spec 18.3)', () => {
    const mean = (region: 1 | 2) =>
      levelsOfRegion(region).reduce((sum, level) => sum + level.fuel, 0) / 12;
    expect(mean(2)).toBeGreaterThan(mean(1) * 1.5);
  });

  it('has a par time on every level', () => {
    for (const level of levelsOfRegion(2)) expect(level.parTime).toBeGreaterThan(0);
  });

  it.each([
    ['en', en],
    ['es', es],
  ])('has a briefing tip for every planet in %s', (_language, catalog) => {
    const tips = (catalog as unknown as { briefingTip: Record<string, string> }).briefingTip;
    for (const level of levelsOfRegion(2)) expect(tips[level.slug]?.length).toBeGreaterThan(10);
  });
});

describe('T-CON: mineral kinds of Region II (spec 18.9)', () => {
  it('uses the colors of the table', () => {
    for (const [kind, color] of Object.entries(REGION_TWO_COLORS)) {
      expect(mineralByKind(kind as never).color).toBe(color);
    }
  });

  it('gives each Region II kind to its level', () => {
    const regionTwo = MINERALS.filter((mineral) => mineral.levelId > 12);
    expect(regionTwo.map((mineral) => mineral.kind)).toEqual(Object.keys(REGION_TWO_COLORS));
  });
});

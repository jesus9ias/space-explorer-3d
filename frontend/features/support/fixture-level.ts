import type { LevelConfig } from '../../src/content/types';

/** A deep point of the fixture's lake, for the water scenarios. Its bed is near y = -12.4. */
export const FIXTURE_LAKE = { x: 85, z: 45 };

/** The small level with known terrain that "a mission on a test level" means (spec 12). */
export function createFixtureLevel(overrides: Partial<LevelConfig> = {}): LevelConfig {
  return {
    id: 0,
    slug: 'fixture',
    name: 'Fixture',
    designation: 'FX-00a',
    worldType: 'verdant',
    distanceLy: 1,
    massEarths: 1,
    radius: 1000,
    gravity: 1,
    wind: 4,
    seaLevel: 0,
    liquid: 'water',
    amp: 50,
    freq: 1.6,
    seed: 11,
    palette: ['#0b2f6e', '#2f7fd8', '#e3d38a', '#3f9f45', '#6e5f50', '#ffffff'],
    atmosphere: '#66aaff',
    sky: { top: '#1a1346', bottom: '#4a2a6b' },
    fuel: 100,
    battery: 100,
    laser: 6,
    tools: ['turbines', 'laser'],
    orbit: { duration: 45, asteroids: 30, pirates: 3 },
    landingDir: [-0.5, -0.37, 0.26],
    siteRange: [40, 110],
    minerals: [
      { id: 'surface-1', type: 'surface', x: -74.7, z: 19.86, mineralKind: 'verdanite' },
      { id: 'surface-2', type: 'surface', x: 8.39, z: 42.47, mineralKind: 'verdanite' },
      { id: 'underwater-1', type: 'underwater', x: 75.58, z: 37.14, mineralKind: 'verdanite' },
      { id: 'buried-1', type: 'buried', x: 44.25, z: -39.16, mineralKind: 'verdanite' },
    ],
    items: [],
    parTime: 180,
    music: 'discovery',
    recommended: [],
    ...overrides,
  };
}

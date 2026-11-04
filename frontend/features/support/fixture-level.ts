import type { LevelConfig } from '../../src/content/types';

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
    landingDir: [0, 1, 0],
    siteRange: [40, 110],
    minerals: [],
    items: [],
    parTime: 180,
    music: 'discovery',
    recommended: [],
    ...overrides,
  };
}

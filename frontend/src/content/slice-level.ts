import type { LevelConfig } from './types';

/**
 * The fixture of the Stage 2 vertical slice: Verdania's identity, with one mineral of each kind
 * of site so that every tool can be played. Stage 3 replaces it with the 12 real levels.
 */
export const SLICE_LEVEL: LevelConfig = {
  id: 1,
  slug: 'verdania',
  name: 'Verdania',
  designation: 'XR-12d',
  worldType: 'verdant',
  distanceLy: 4.2,
  massEarths: 0.4,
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
  orbit: { duration: 30, asteroids: 25, pirates: 1 },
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
};

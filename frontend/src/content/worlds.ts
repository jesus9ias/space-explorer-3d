import type { AsteroidMix, Hex, WorldType } from './types';

export const WORLD_ICONS: Record<WorldType, string> = {
  verdant: '🌿',
  volcanic: '🌋',
  frozen: '❄️',
  desert: '🏜️',
  oceanic: '🌊',
  barren: '🌑',
  toxic: '☣️',
  crystalline: '💎',
  storm: '🌩️',
  metallic: '⚙️',
};

export interface WorldLook {
  sun: { color: Hex; intensity: number };
  ambient: { sky: Hex; ground: Hex; intensity: number };
  particles: {
    color: Hex;
    count: number;
    size: number;
    opacity: number;
    /** Metres per second. A negative fall rises, as embers do. */
    fall: number;
    drift: number;
    /** How far the wind of the level carries them. */
    windFollow: number;
  };
}

/** What makes the air of each world different (spec 9.1). */
export const WORLD_LOOKS: Record<WorldType, WorldLook> = {
  verdant: {
    sun: { color: '#fff4d6', intensity: 2.5 },
    ambient: { sky: '#bcd8ff', ground: '#33401f', intensity: 0.75 },
    particles: {
      color: '#f1f5a8',
      count: 220,
      size: 0.35,
      opacity: 0.7,
      fall: 0.25,
      drift: 0.6,
      windFollow: 0.4,
    },
  },
  volcanic: {
    sun: { color: '#ffb27a', intensity: 2.1 },
    ambient: { sky: '#a8604a', ground: '#3a120a', intensity: 0.8 },
    particles: {
      color: '#ff7a2e',
      count: 320,
      size: 0.3,
      opacity: 0.9,
      fall: -1.6,
      drift: 0.8,
      windFollow: 0.5,
    },
  },
  frozen: {
    sun: { color: '#dcecff', intensity: 2.7 },
    ambient: { sky: '#cfe6ff', ground: '#46566e', intensity: 0.85 },
    particles: {
      color: '#ffffff',
      count: 500,
      size: 0.28,
      opacity: 0.85,
      fall: 2.2,
      drift: 0.7,
      windFollow: 0.8,
    },
  },
  desert: {
    sun: { color: '#ffe0a8', intensity: 2.9 },
    ambient: { sky: '#e6c79a', ground: '#54391e', intensity: 0.7 },
    particles: {
      color: '#d9b070',
      count: 420,
      size: 0.32,
      opacity: 0.45,
      fall: 0.1,
      drift: 2.4,
      windFollow: 1,
    },
  },
  oceanic: {
    sun: { color: '#e8f6ff', intensity: 2.4 },
    ambient: { sky: '#a5d6f2', ground: '#123c52', intensity: 0.85 },
    particles: {
      color: '#d8f4ff',
      count: 260,
      size: 0.22,
      opacity: 0.55,
      fall: 0.6,
      drift: 1,
      windFollow: 0.7,
    },
  },
  barren: {
    sun: { color: '#f2eee6', intensity: 3 },
    ambient: { sky: '#6f6c78', ground: '#1d1b20', intensity: 0.45 },
    particles: {
      color: '#a9a4a0',
      count: 90,
      size: 0.2,
      opacity: 0.35,
      fall: 0.05,
      drift: 0.25,
      windFollow: 0.2,
    },
  },
  toxic: {
    sun: { color: '#e4f59a', intensity: 2 },
    ambient: { sky: '#a7bf63', ground: '#2c3312', intensity: 0.8 },
    particles: {
      color: '#b6ff4d',
      count: 300,
      size: 0.4,
      opacity: 0.6,
      fall: -0.3,
      drift: 0.5,
      windFollow: 0.4,
    },
  },
  crystalline: {
    sun: { color: '#f0dcff', intensity: 2.6 },
    ambient: { sky: '#cdb8f5', ground: '#32245a', intensity: 0.85 },
    particles: {
      color: '#e8c8ff',
      count: 240,
      size: 0.26,
      opacity: 0.9,
      fall: 0.15,
      drift: 0.3,
      windFollow: 0.2,
    },
  },
  storm: {
    sun: { color: '#c2cce0', intensity: 1.7 },
    ambient: { sky: '#7f8ca6', ground: '#20242e', intensity: 0.75 },
    particles: {
      color: '#c5d6ee',
      count: 600,
      size: 0.2,
      opacity: 0.6,
      fall: 16,
      drift: 3,
      windFollow: 1,
    },
  },
  metallic: {
    sun: { color: '#fff0dd', intensity: 2.8 },
    ambient: { sky: '#9aa0a8', ground: '#2c2a28', intensity: 0.6 },
    particles: {
      color: '#ffc26a',
      count: 130,
      size: 0.18,
      opacity: 0.85,
      fall: 0.8,
      drift: 0.9,
      windFollow: 0.3,
    },
  },
};

/** The asteroid kinds of each world's orbit (spec 19.1). A level may set its own instead. */
export const ORBIT_MIX_BY_WORLD: Record<WorldType, AsteroidMix> = {
  verdant: { pebble: 0.3, rock: 0.7 },
  volcanic: { pebble: 0.2, rock: 0.4, boulder: 0.4 },
  frozen: { pebble: 0.2, rock: 0.3, shard: 0.5 },
  desert: { pebble: 0.5, rock: 0.5 },
  oceanic: { pebble: 0.3, rock: 0.6, shard: 0.1 },
  barren: { rock: 0.6, boulder: 0.4 },
  toxic: { pebble: 0.3, rock: 0.5, shard: 0.2 },
  crystalline: { pebble: 0.3, rock: 0.1, shard: 0.6 },
  storm: { pebble: 0.5, rock: 0.4, boulder: 0.1 },
  metallic: { pebble: 0.1, rock: 0.4, boulder: 0.3, shard: 0.2 },
};

import './zod-setup';
import { z } from 'zod';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);

const tool = z.enum(['turbines', 'laser']);

const moduleId = z.enum([
  'fuel_tank_1',
  'fuel_tank_2',
  'battery_1',
  'battery_2',
  'laser_cap',
  'radar_array',
  'prospector',
  'hull_plating',
  'shield_1',
  'shield_2',
  'gyro',
  'shocks',
]);

const siteType = z.enum(['surface', 'underwater', 'buried', 'carried']);

const alienSite = z.object({
  id: z.string().min(1),
  kind: z.enum(['sentinel', 'carrier', 'drone', 'interceptor']),
  x: z.number(),
  z: z.number(),
  y: z.number().positive().optional(),
  guards: z.string().min(1).optional(),
  drop: z
    .union([
      z.object({ mineral: z.string().min(1) }),
      z.object({ relic: z.enum(['disruptor_shard', 'prism_lens', 'power_cell']) }),
    ])
    .optional(),
});

const mineralSite = z.object({
  id: z.string().min(1),
  type: siteType,
  x: z.number(),
  z: z.number(),
  mineralKind: z.string().min(1),
});

const itemSite = z.object({
  id: z.string().min(1),
  moduleId,
  type: siteType,
  x: z.number(),
  z: z.number(),
  requires: z.array(tool),
});

const interval = z.tuple([z.number().positive(), z.number().positive()]);

/** Spec 18.4. */
const weather = z.object({
  lightning: z.object({ interval }).optional(),
  gusts: z
    .object({ strength: z.number().positive(), interval, duration: z.number().positive() })
    .optional(),
  ionStorm: z.boolean().optional(),
  night: z.boolean().optional(),
  meteors: z.object({ interval }).optional(),
});

/** Spec 6.1. Tests check every level against this. */
export const levelSchema = z.object({
  id: z.number().int().positive(),
  region: z.union([z.literal(1), z.literal(2)]).optional(),
  weather: weather.optional(),
  slug: z.string().regex(/^[a-z]+$/),
  name: z.string().min(1),
  designation: z.string().min(1),
  worldType: z.enum([
    'verdant',
    'volcanic',
    'frozen',
    'desert',
    'oceanic',
    'barren',
    'toxic',
    'crystalline',
    'storm',
    'metallic',
  ]),
  distanceLy: z.number().positive(),
  massEarths: z.number().positive(),
  radius: z.number().positive(),
  gravity: z.number().positive(),
  wind: z.number().nonnegative(),
  seaLevel: z.number(),
  liquid: z.enum(['none', 'water', 'acid', 'lava']),
  amp: z.number().positive(),
  freq: z.number().positive(),
  seed: z.number().int(),
  palette: z.tuple([hex, hex, hex, hex, hex, hex]),
  atmosphere: hex,
  sky: z.object({ top: hex, bottom: hex }),
  fuel: z.number().positive(),
  battery: z.number().nonnegative(),
  laser: z.number().nonnegative(),
  tools: z.array(tool),
  orbit: z.object({
    duration: z.number().positive(),
    asteroids: z.number().int().positive(),
    pirates: z.number().int().nonnegative(),
    fighters: z.number().int().nonnegative().optional(),
  }),
  landingDir: z.tuple([z.number(), z.number(), z.number()]),
  siteRange: z.tuple([z.number().positive(), z.number().positive()]),
  minerals: z.array(mineralSite).min(1),
  items: z.array(itemSite),
  parTime: z.number().positive(),
  music: z.enum([
    'menu',
    'discovery',
    'heat',
    'ice',
    'dust',
    'hazard',
    'wonder',
    'storm',
    'frontier',
    'siege',
  ]),
  recommended: z.array(moduleId),
  aliens: z.array(alienSite).optional(),
});

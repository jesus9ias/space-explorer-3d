export type Hex = string;

export type ToolId = 'turbines' | 'laser';

/** Region I's 12 modules, then Region II's 8 (spec 7.3, 18.7). */
export const MODULE_IDS = [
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
  'fuel_tank_3',
  'deflector',
  'storm_sensor',
  'battery_3',
  'targeting',
  'insulated_engines',
  'hull_plating_2',
  'laser_cap_2',
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

/** The kinds of asteroid in orbit (spec 19.1). */
export const ASTEROID_KIND_IDS = ['pebble', 'rock', 'boulder', 'shard'] as const;
export type AsteroidKind = (typeof ASTEROID_KIND_IDS)[number];
/** A weight for each kind. A kind left out is never drawn. */
export type AsteroidMix = Partial<Record<AsteroidKind, number>>;

export type WorldType =
  | 'verdant'
  | 'volcanic'
  | 'frozen'
  | 'desert'
  | 'oceanic'
  | 'barren'
  | 'toxic'
  | 'crystalline'
  | 'storm'
  | 'metallic';

export type MineralKind =
  | 'verdanite'
  | 'ferrumite'
  | 'cryolite'
  | 'aridite'
  | 'pyrolite'
  | 'marisite'
  | 'cavusite'
  | 'toxinite'
  | 'prismatite'
  | 'stormite'
  | 'ferroxite'
  | 'terminite'
  | 'umbrite'
  | 'pyrrhite'
  | 'nimbite'
  | 'thalassite'
  | 'vitriolite'
  | 'fulgurite'
  | 'glaciemite'
  | 'spectrite'
  | 'tempestite'
  | 'scorite'
  | 'mordraxite'
  | 'xaugorite';

export type TrackId =
  | 'menu'
  | 'discovery'
  | 'heat'
  | 'ice'
  | 'dust'
  | 'hazard'
  | 'wonder'
  | 'storm'
  | 'frontier'
  | 'siege'
  | 'warlord'
  | 'outro'
  | 'farewell'
  | 'homecoming';

export type Liquid = 'none' | 'water' | 'acid' | 'lava';

/** A carried mineral is held by a carrier until it falls (spec 18.5). */
export type SiteType = 'surface' | 'underwater' | 'buried' | 'carried';

export type AlienKind = 'sentinel' | 'carrier' | 'drone' | 'interceptor';

export type RelicId = 'disruptor_shard' | 'prism_lens' | 'power_cell';

/** An alien of the Xaugork, baked like the sites (spec 18.5, 18.12). */
export interface AlienSite {
  id: string;
  kind: AlienKind;
  /** For a drone, the center of its circle. */
  x: number;
  z: number;
  /** An interceptor's altitude. */
  y?: number;
  /** The id of the mineral site it guards. */
  guards?: string;
  drop?: { mineral: string } | { relic: RelicId };
}

export interface MineralSite {
  id: string;
  type: SiteType;
  x: number;
  z: number;
  mineralKind: MineralKind;
}

export interface ItemSite {
  id: string;
  moduleId: ModuleId;
  type: SiteType;
  x: number;
  z: number;
  requires: ToolId[];
}

export type Region = 1 | 2;

/** The deterministic hazards of a Region II level (spec 18.4). */
export interface WeatherConfig {
  lightning?: { interval: [number, number] };
  gusts?: { strength: number; interval: [number, number]; duration: number };
  ionStorm?: boolean;
  night?: boolean;
  meteors?: { interval: [number, number] };
}

export interface LevelConfig {
  id: number;
  /** Region I when left out (spec 18.1). */
  region?: Region;
  /** Region II only (spec 18.4). */
  weather?: WeatherConfig;
  slug: string;
  name: string;
  designation: string;
  worldType: WorldType;
  distanceLy: number;
  massEarths: number;
  radius: number;
  gravity: number;
  wind: number;
  seaLevel: number;
  liquid: Liquid;
  amp: number;
  freq: number;
  seed: number;
  palette: [Hex, Hex, Hex, Hex, Hex, Hex];
  atmosphere: Hex;
  sky: { top: Hex; bottom: Hex };
  fuel: number;
  battery: number;
  laser: number;
  tools: ToolId[];
  /**
   * fighters: the Xaugork's pool in orbit, Region II only (spec 18.5). asteroidMix and aggression:
   * the asteroid kinds and how hard the ships hunt (spec 19).
   */
  orbit: {
    duration: number;
    asteroids: number;
    pirates: number;
    fighters?: number;
    asteroidMix?: AsteroidMix;
    aggression?: number;
  };
  landingDir: [number, number, number];
  siteRange: [number, number];
  minerals: MineralSite[];
  items: ItemSite[];
  parTime: number;
  music: TrackId;
  recommended: ModuleId[];
  /** Region II only (spec 18.5). */
  aliens?: AlienSite[];
  /** Level 24 only: the Warlord arrives when the mission enters ESCAPE (spec 18.8). */
  boss?: 'warlord';
}

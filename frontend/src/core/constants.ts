import type { AsteroidKind } from '../content/types';

/** Every gameplay number lives here or in level data (spec 3.5). Values come from spec section 5. */
export const CONSTANTS = {
  DEPARTURE_TIME: 7,
  ENTRY_TIME: 1.4,
  EXPLOSION_TIME: 2.2,
  START_HP: 3,

  // Orbit
  FORWARD_SPEED: 40,
  BOOST_MULTIPLIER: 2,
  ORBIT_ACCEL: 60,
  ORBIT_DRAG: 2.5,
  FIELD_HALF_X: 60,
  FIELD_HALF_Y: 35,
  AIMED_ASTEROID_CHANCE: 0.15,
  AIMED_ASTEROID_SPREAD: 4,
  KNOCKBACK: 25,
  INVULNERABLE_TIME: 1.5,
  LANDER_HIT_RADIUS: 0.8,
  LANDER_CENTER_HEIGHT: 0.9,
  ASTEROID_SCALE_MIN: 1,
  ASTEROID_SCALE_MAX: 5,
  ASTEROID_RADIUS_FACTOR: 0.9,
  ASTEROID_SPAWN_Z_NEAR: 120,
  ASTEROID_RESPAWN_Z_NEAR: 500,
  ASTEROID_SPAWN_Z_FAR: 700,
  ASTEROID_RECYCLE_Z: 15,
  ASTEROID_DRIFT_XY: 2,
  ASTEROID_DRIFT_Z: 5,
  PIRATE_HIT_RADIUS: 2.2,
  PIRATE_SPAWN_X_MIN: 90,
  PIRATE_SPAWN_X_MAX: 130,
  PIRATE_SPAWN_Y: 20,
  PIRATE_SPAWN_Z_MIN: 60,
  PIRATE_SPAWN_Z_MAX: 160,
  PIRATE_AIM_XY: 3,
  PIRATE_AIM_Z: 5,
  PIRATE_SPEED_MIN: 30,
  PIRATE_SPEED_MAX: 45,
  PIRATE_CURVE: 10,
  PIRATE_CURVE_RATE: 2,
  PIRATE_MAX_LIFE: 10,
  PIRATE_RECYCLE_Z: 20,
  PIRATE_FIRST_DELAY_MIN: 2,
  PIRATE_FIRST_DELAY_MAX: 8,
  PIRATE_RESPAWN_DELAY_MIN: 1,
  PIRATE_RESPAWN_DELAY_MAX: 4,
  PIRATE_HIT_DELAY_MIN: 2,
  PIRATE_HIT_DELAY_MAX: 5,
  PIRATE_SPAWN_END: 0.95,

  // Flight
  START_ALTITUDE: 700,
  ENTRY_SPEED: 8,
  BASE_GRAVITY: 6,
  THRUST: 22,
  V_DRAG: 0.12,
  H_ACCEL: 25,
  H_DRAG: 0.8,
  FUEL_BURN: 2,
  SIDE_BURN: 0.5,
  HOP_SPEED: 10,
  HOP_FUEL: 2,
  SAFE_IMPACT: 10,
  CRASH_IMPACT: 30,
  STRANDED_TIMEOUT: 3,
  IMPACT_SIDE_FACTOR: 0.5,

  // Water
  TURBINE_BURN: 6,
  ACID_BURN_MULTIPLIER: 2,
  SOLAR_CHARGE: 1.5,
  TURBINE_UP: 14,
  TURBINE_ACCEL: 20,
  WATER_DRAG: 2,
  WATER_GRAVITY: 0.35,
  WATER_LINE_OFFSET: 0.8,

  // Minerals and tools
  CONTACT_RADIUS: 3,
  CRYSTAL_HEIGHT: 1.2,
  RADAR_RADIUS: 50,
  RADAR_COOLDOWN: 1.5,
  RADAR_ROUNDING: 10,
  BEACON_TIME: 6,
  DIG_RATE: 1.5,
  CRATER_RADIUS: 6,
  CRATER_MERGE_DISTANCE: 2.5,
  BURIED_DEPTH: 3,
  EXPOSE_MARGIN: 0.5,

  // Escape
  ESCAPE_ARM_MARGIN: 100,
  ESCAPE_WARN_MARGIN: 200,
  ESCAPE_WARN_INTERVAL: 0.5,

  // Tools unlocked on a level that does not list them
  UNLOCKED_BATTERY: 60,
  UNLOCKED_LASER: 6,
};

export type GameConstants = typeof CONSTANTS;

/** Metres under which a module signal reads strong. Outside the frozen constants (D-44). */
export const RADAR_STRONG_SIGNAL = 100;

/** The shape of the wind formula in spec 5.2. Levels set its strength. */
export const WIND_NOISE = {
  ANGLE_RATE: 0.05,
  ANGLE_OFFSET: 3.7,
  STRENGTH_RATE: 0.1,
  STRENGTH_OFFSET: 9.1,
  STRENGTH_BASE: 0.6,
  STRENGTH_VARIATION: 0.4,
};

/**
 * The values of Region II's combat (spec 18.12). They live apart from GameConstants, so that the
 * frozen constants of the earlier tests stay as they are (D-56).
 */
export const COMBAT = {
  ALIEN_GUARD_RADIUS: 15,
  ALIEN_SHOT_RADIUS: 2,
  /** Height of a ground alien's center above the ground. */
  ALIEN_CENTER_HEIGHT: 1.5,
  DRONE_HEIGHT: 12,
  DRONE_ORBIT_RADIUS: 20,
  DRONE_ORBIT_RATE: 0.4,
  LOS_STEP: 2,
  LOS_MARGIN: 1.5,
  LASER_RANGE: 45,
  LASER_DPS: 2,
  LASER_FIRE_DRAIN: 1,
  POWER_CELL_LASER: 4,
  LIGHTNING_AIMED_CHANCE: 0.35,
  LIGHTNING_SCATTER: 30,
  LIGHTNING_WARNING: 1.5,
  LIGHTNING_RADIUS: 8,
  ENGINE_FAULT_TIME: 6,
  ENGINE_FAULT_THRUST: 0.5,
  ION_RADAR_FACTOR: 0.6,
  ION_ROUNDING: 50,
  METEOR_RADIUS: 6,
  METEOR_CRATER_DEPTH: 2,
  FIGHTER_SPAWN_Z_MIN: 150,
  FIGHTER_SPAWN_Z_MAX: 250,
  /** A fighter's post beside the lander is between these distances from it. */
  FIGHTER_POST_MIN: 8,
  FIGHTER_SPAWN_XY: 20,
  FIGHTER_HOLD_Z: 90,
  FIGHTER_TRACK_SPEED: 6,
  FIGHTER_COOLDOWN_MIN: 2.5,
  FIGHTER_COOLDOWN_MAX: 4,
  FIGHTER_CHARGE: 1,
  FIGHTER_BOLT_SPEED: 120,
  BOLT_HIT_RADIUS: 0.6,
  FIGHTER_MAX_LIFE: 12,
  ALIEN_KINDS: {
    sentinel: { hp: 2, sight: 60, charge: 1.2, cooldown: 2.5 },
    carrier: { hp: 4, sight: 60, charge: 1.2, cooldown: 3 },
    drone: { hp: 1, sight: 70, charge: 1, cooldown: 2 },
    interceptor: { hp: 1, sight: 120, charge: 1, cooldown: 2.5 },
  },
};

export type CombatConstants = typeof COMBAT;

/**
 * The Warlord of level 24 (spec 18.8, 18.12). A group of its own, so that the frozen combat values
 * of the earlier tests stay as they are.
 */
export const BOSS = {
  BOSS_HP: 40,
  BOSS_RADIUS: 6,
  BOSS_ARRIVAL_TIME: 4,
  BOSS_ALTITUDE: 35,
  BOSS_DISTANCE: 70,
  BOSS_SPEED: 4,
  DISRUPTOR_RANGE: 70,
  SHIELD_DOWN_TIME: 8,
  DISRUPTOR_COOLDOWN: 6,
  BOSS_CHARGE: 1.2,
  BOSS_COOLDOWN: 3,
  BOSS_COOLDOWN_ENRAGED: 1.8,
  BOSS_VOLLEY: 3,
  BOSS_SPREAD: 5,
  BOSS_DRONES: 2,
};

export type BossConstants = typeof BOSS;

/** How an asteroid kind spawns (spec 19.1). Drifts are in u/s, "cross" is the shard's crossing. */
export interface AsteroidKindValues {
  scaleMin: number;
  scaleMax: number;
  stretch: number;
  driftXY: number;
  crossMin: number;
  crossMax: number;
  driftZMin: number;
  driftZMax: number;
}

/**
 * Asteroid kinds and hunters (spec 19). A group of its own, so that the frozen constants and
 * combat values of the earlier tests stay as they are (D-56, D-70).
 */
export const ORBIT_VARIETY = {
  ASTEROID_KINDS: {
    pebble: {
      scaleMin: 0.5,
      scaleMax: 1.2,
      stretch: 1,
      driftXY: 3,
      crossMin: 0,
      crossMax: 0,
      driftZMin: 10,
      driftZMax: 25,
    },
    rock: {
      scaleMin: 1,
      scaleMax: 5,
      stretch: 1,
      driftXY: 2,
      crossMin: 0,
      crossMax: 0,
      driftZMin: -5,
      driftZMax: 5,
    },
    boulder: {
      scaleMin: 6,
      scaleMax: 9,
      stretch: 1,
      driftXY: 0.8,
      crossMin: 0,
      crossMax: 0,
      driftZMin: -2,
      driftZMax: 2,
    },
    shard: {
      scaleMin: 1,
      scaleMax: 2.2,
      stretch: 3.5,
      driftXY: 2,
      crossMin: 5,
      crossMax: 10,
      driftZMin: -5,
      driftZMax: 5,
    },
  } satisfies Record<AsteroidKind, AsteroidKindValues>,
  PIRATE_TURN_RATE: 1.2,
  PIRATE_LEAD_MAX: 1.5,
  PIRATE_BREAK_Z: 30,
  PIRATE_PAIR_AGGRESSION: 0.5,
  PIRATE_PAIR_DELAY: 0.4,
  FIGHTER_TRACK_BOOST: 1.5,
  FIGHTER_COOLDOWN_CUT: 0.3,
  FIGHTER_FAN_AGGRESSION: 0.6,
  FIGHTER_FAN_BOLTS: 3,
  FIGHTER_FAN_SPREAD: 6,
  FIGHTER_DIVE_AGGRESSION: 0.5,
  FIGHTER_DIVE_SPEED: 70,
};

export type VarietyConstants = typeof ORBIT_VARIETY;
export type AsteroidKinds = VarietyConstants['ASTEROID_KINDS'];

/** Absorbs floating point error when a timer that adds dt is compared to its limit. */
export const TIME_EPSILON = 1e-9;

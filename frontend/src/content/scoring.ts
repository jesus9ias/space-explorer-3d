/** The weights of the score formula (spec 7.7, D-26). */
export const SCORING = {
  BASE: 1000,
  PER_MINERAL: 150,
  PER_ITEM: 200,
  PER_FUEL_PERCENT: 5,
  PER_HP: 200,
  PER_SECOND_UNDER_PAR: 5,
} as const;

export const TOP_RUNS_KEPT = 10;

export const PLAYER_NAME_MAX = 16;

import type { GameConstants } from '../constants';

const SIMULATION_STEP = 0.05;

/**
 * Fuel of a full-thrust climb from the ground to the escape altitude, with drag.
 * The HUD marks it on the fuel gauge (spec 11).
 */
export function escapeReserve(gravityMultiplier: number, c: GameConstants): number {
  const netAcceleration = c.THRUST - c.BASE_GRAVITY * gravityMultiplier;
  if (netAcceleration <= 0) return Number.POSITIVE_INFINITY;

  let y = 0;
  let vy = 0;
  let time = 0;
  while (y < c.START_ALTITUDE) {
    vy += (netAcceleration - c.V_DRAG * vy) * SIMULATION_STEP;
    y += vy * SIMULATION_STEP;
    time += SIMULATION_STEP;
  }
  return time * c.FUEL_BURN;
}

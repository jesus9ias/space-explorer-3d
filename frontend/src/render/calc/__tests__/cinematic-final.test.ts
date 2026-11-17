// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { arrivalPath, fireworkBurst, homeWormhole } from '../cinematic';

describe('T-CINEMA: the paths of the final ending', () => {
  it('brings the ship toward Earth, past the camera, only ever forward', () => {
    let last = Infinity;
    for (let progress = 0; progress <= 1; progress += 0.05) {
      const { ship } = arrivalPath(progress);
      expect(ship[2]).toBeLessThan(last);
      last = ship[2];
    }
    const start = arrivalPath(0);
    const end = arrivalPath(1);
    expect(start.ship[2]).toBeGreaterThan(start.camera[2]);
    expect(end.ship[2]).toBeLessThan(end.camera[2]);
  });

  it('opens the wormhole, warms its light, and only then takes the ship in', () => {
    expect(homeWormhole(0)).toEqual({ open: 0, warmth: 0, entry: 0 });
    const opened = homeWormhole(0.3);
    expect(opened.open).toBe(1);
    expect(opened.entry).toBe(0);
    const warm = homeWormhole(0.45);
    expect(warm.warmth).toBe(1);
    expect(warm.entry).toBe(0);
    expect(homeWormhole(1).entry).toBe(1);
  });

  it('bursts a firework at each interval, and says how old the current one is', () => {
    expect(fireworkBurst(0, 1600)).toEqual({ index: 0, ageMs: 0 });
    expect(fireworkBurst(4000, 1600)).toEqual({ index: 2, ageMs: 800 });
  });
});

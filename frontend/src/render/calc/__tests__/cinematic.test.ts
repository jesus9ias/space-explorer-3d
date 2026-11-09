// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  blackoutAt,
  lightLevel,
  relightDarkness,
  shotBlackness,
  shotProgress,
  signalGreens,
  wormholeEntry,
} from '../cinematic';

describe('T-CINEMA: the clock of a shot', () => {
  it('runs from 0 to 1 and stays within them', () => {
    expect(shotProgress(0, 1000)).toBe(0);
    expect(shotProgress(500, 1000)).toBe(0.5);
    expect(shotProgress(1000, 1000)).toBe(1);
    expect(shotProgress(5000, 1000)).toBe(1);
    expect(shotProgress(-5, 1000)).toBe(0);
  });
});

describe('T-CINEMA: the fades of a shot', () => {
  const timing = { durationMs: 2000, fadeOut: true };

  it('comes out of black', () => {
    expect(shotBlackness(0, timing, 100)).toBe(1);
    expect(shotBlackness(50, timing, 100)).toBeCloseTo(0.5);
    expect(shotBlackness(100, timing, 100)).toBe(0);
  });

  it('goes back to black at its end, and stays there', () => {
    expect(shotBlackness(1900, timing, 100)).toBe(0);
    expect(shotBlackness(1950, timing, 100)).toBeCloseTo(0.5);
    expect(shotBlackness(2000, timing, 100)).toBe(1);
    expect(shotBlackness(9000, timing, 100)).toBe(1);
  });

  it('holds its picture when it does not fade out', () => {
    expect(shotBlackness(9000, { durationMs: 2000, fadeOut: false }, 100)).toBe(0);
  });
});

describe('T-CINEMA: the entry into the wormhole', () => {
  it('starts with the ship whole, and far from the wormhole', () => {
    const start = wormholeEntry(0);
    expect(start.travel).toBe(0);
    expect(start.scale).toBe(1);
    expect(start.stretch).toBe(1);
    expect(start.holeOpen).toBe(1);
  });

  it('stretches the ship as it arrives', () => {
    expect(wormholeEntry(0.6).stretch).toBeGreaterThan(1);
    expect(wormholeEntry(0.6).travel).toBeGreaterThan(wormholeEntry(0.3).travel);
  });

  it('ends with the ship gone and the wormhole closed', () => {
    const end = wormholeEntry(1);
    expect(end.travel).toBe(1);
    expect(end.scale).toBe(0);
    expect(end.holeOpen).toBe(0);
    expect(end.flash).toBe(0);
  });

  it('flashes once, when the ship disappears', () => {
    const flashes = [0, 0.2, 0.4, 0.6, 0.72, 0.8, 0.9, 1].map((k) => wormholeEntry(k).flash);
    expect(Math.max(...flashes)).toBeGreaterThan(0.5);
    expect(flashes[0]).toBe(0);
  });

  it('never moves the ship backward', () => {
    let last = 0;
    for (let k = 0; k <= 1; k += 0.01) {
      const { travel } = wormholeEntry(k);
      expect(travel).toBeGreaterThanOrEqual(last);
      last = travel;
    }
  });
});

describe('T-CINEMA: the windows of the city', () => {
  it('go dark over the blackout', () => {
    expect(blackoutAt(0)).toBeLessThan(0.05);
    expect(blackoutAt(1)).toBeGreaterThan(0.9);
    expect(blackoutAt(0.6)).toBeGreaterThan(blackoutAt(0.3));
  });
});

describe('T-CINEMA: a shot that continues the last picture', () => {
  it('does not come out of black', () => {
    expect(shotBlackness(0, { durationMs: 2000, fadeOut: true, fadeIn: false }, 100)).toBe(0);
  });
});

describe('T-CINEMA: the signal of the bay', () => {
  it('turns green one light at a time', () => {
    expect(signalGreens(0)).toBe(0);
    expect(signalGreens(0.5)).toBeGreaterThan(0);
    expect(signalGreens(1)).toBe(3);
  });
});

describe('T-CINEMA: a shot that holds black before it shows', () => {
  it('stays black for its hold, and then fades in', () => {
    const timing = { durationMs: 6000, fadeOut: true, blackMs: 2500 };
    expect(shotBlackness(0, timing, 100)).toBe(1);
    expect(shotBlackness(2500, timing, 100)).toBe(1);
    expect(shotBlackness(2550, timing, 100)).toBeCloseTo(0.5);
    expect(shotBlackness(2600, timing, 100)).toBe(0);
  });
});

describe('T-CINEMA: the city lights up again', () => {
  it('goes from dark to lit, and only gets lighter', () => {
    expect(relightDarkness(0)).toBeGreaterThan(0.95);
    expect(relightDarkness(1)).toBeLessThan(0.05);
    expect(relightDarkness(0.6)).toBeLessThan(relightDarkness(0.3));
  });
});

describe('T-CINEMA: the lights of Earth', () => {
  it('turns each light on when its moment comes, and keeps it on', () => {
    expect(lightLevel(0, 0)).toBe(0);
    expect(lightLevel(1, 0)).toBe(1);
    expect(lightLevel(1, 1)).toBe(1);
    expect(lightLevel(0.5, 0.9)).toBe(0);
    expect(lightLevel(0.9, 0.1)).toBe(1);
  });

  it('turns the early lights on before the late ones', () => {
    for (const progress of [0.3, 0.5, 0.7]) {
      expect(lightLevel(progress, 0.2)).toBeGreaterThanOrEqual(lightLevel(progress, 0.8));
    }
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  beaconLevel,
  blockLit,
  departurePath,
  landerExit,
  signalGreens,
  starsOut,
} from '../cinematic';

const distance = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe('T-CINEMA: the stars over the city', () => {
  it('stay hidden while the city is lit, and come out as it goes dark', () => {
    expect(starsOut(0)).toBe(0);
    expect(starsOut(0.2)).toBe(0);
    expect(starsOut(1)).toBe(1);
    expect(starsOut(0.8)).toBeGreaterThan(starsOut(0.5));
  });
});

describe('T-CINEMA: the beacons of the tallest towers', () => {
  it('flash once a period, briefly, and are otherwise off', () => {
    const samples = Array.from({ length: 200 }, (_, i) => beaconLevel((i / 200) * 1.6, 0));
    const on = samples.filter((level) => level === 1).length;
    expect(samples.every((level) => level === 0 || level === 1)).toBe(true);
    expect(on).toBeGreaterThan(0);
    expect(on).toBeLessThan(samples.length * 0.25);
  });

  it('flash at different moments with different phases', () => {
    const moment = Array.from({ length: 200 }, (_, i) => (i / 200) * 1.6).find(
      (seconds) => beaconLevel(seconds, 0) === 1,
    )!;
    expect(beaconLevel(moment, 0.5)).toBe(0);
  });
});

describe('T-CINEMA: a block of the city', () => {
  it('is lit before its turn, dark after it, and halfway at its turn', () => {
    expect(blockLit(0, 0.5)).toBe(1);
    expect(blockLit(1, 0.5)).toBe(0);
    expect(blockLit(0.5, 0.5)).toBeCloseTo(0.5);
    expect(blockLit(0.4, 0.5)).toBeGreaterThan(blockLit(0.6, 0.5));
  });
});

describe('T-CINEMA: the way out of the departure', () => {
  it('only moves the ship forward, away from Earth', () => {
    let last = -Infinity;
    for (let k = 0; k <= 1; k += 0.01) {
      const { ship } = departurePath(k);
      expect(ship[2]).toBeGreaterThanOrEqual(last);
      last = ship[2];
    }
  });

  it('passes close by the camera early, and ends far from it', () => {
    const start = departurePath(0);
    const end = departurePath(1);
    expect(distance(start.ship, start.camera)).toBeLessThan(distance(end.ship, end.camera) / 4);
    const passed = Array.from({ length: 50 }, (_, i) => i / 100).find(
      (k) => departurePath(k).ship[2] > departurePath(k).camera[2],
    );
    expect(passed).toBeDefined();
    expect(passed!).toBeLessThan(0.5);
  });

  it('keeps the camera on the ship', () => {
    for (const k of [0, 0.3, 0.7, 1]) {
      const { ship, look } = departurePath(k);
      expect(distance(ship, look)).toBeLessThan(100);
    }
  });
});

describe('T-CINEMA: the lander leaving the bay', () => {
  const steps = Array.from({ length: 101 }, (_, i) => i / 100);

  it('starts with the signal red, the door closed and the lander inside', () => {
    expect(landerExit(0)).toEqual({ signal: 0, door: 0, out: 0, follow: 0 });
  });

  it('opens the door only once the signal is green', () => {
    for (const k of steps) {
      const { signal, door } = landerExit(k);
      if (door > 0) expect(signalGreens(signal)).toBe(3);
    }
  });

  it('lets the lander out only once the door is open', () => {
    for (const k of steps) {
      const { door, out } = landerExit(k);
      if (out > 0) expect(door).toBeGreaterThan(0.85);
    }
  });

  it('flies the lander out without going back, and ends with the camera on it', () => {
    let last = 0;
    for (const k of steps) {
      const { out } = landerExit(k);
      expect(out).toBeGreaterThanOrEqual(last);
      last = out;
    }
    expect(landerExit(1).out).toBe(1);
    expect(landerExit(0.4).follow).toBe(0);
    expect(landerExit(1).follow).toBe(1);
  });
});

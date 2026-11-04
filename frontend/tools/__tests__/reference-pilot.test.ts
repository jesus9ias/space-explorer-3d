// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createFixtureLevel } from '../../features/support/fixture-level';
import { playMission } from '../reference-pilot';

describe('reference pilot', () => {
  it.each([1, 2, 3, 4, 5])('completes the fixture level on orbit seed %i', (orbitSeed) => {
    const result = playMission(createFixtureLevel(), { orbitSeed });
    expect(result.log.join('\n')).toContain('COMPLETE');
    expect(result.state.phase).toBe('COMPLETE');
    expect(result.state.minerals.every((mineral) => mineral.collected)).toBe(true);
    expect(result.state.fuel).toBeGreaterThan(0);
  });

  it('plays with no modules, through step() alone, and is deterministic', () => {
    const first = playMission(createFixtureLevel(), { orbitSeed: 9 });
    const second = playMission(createFixtureLevel(), { orbitSeed: 9 });
    expect(first.state.time).toBe(second.state.time);
    expect(first.state.fuel).toBe(second.state.fuel);
  });

  it('reports what it did', () => {
    const { fuelLeftPercent, seconds } = playMission(createFixtureLevel(), { orbitSeed: 1 });
    expect(fuelLeftPercent).toBeGreaterThan(0);
    expect(fuelLeftPercent).toBeLessThanOrEqual(100);
    expect(seconds).toBeGreaterThan(45);
  });
});

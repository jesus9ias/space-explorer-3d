// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createMothershipModel } from '../mothership';
import { createSleepChamberModel } from '../sleep-chamber';

describe('T-CINEMA: the lights of the mothership', () => {
  it('has red to port, green to starboard and strobes that blink', () => {
    const ship = createMothershipModel();
    // The nose is toward +Z and up is +Y, so port is the +X side and starboard the -X side.
    expect(ship.navigationLights.port.position.x).toBeGreaterThan(0);
    expect(ship.navigationLights.starboard.position.x).toBeLessThan(0);
    expect(ship.strobes.length).toBeGreaterThanOrEqual(2);
    const seen = new Set<boolean>();
    for (let i = 0; i < 40; i++) {
      ship.update(0.05);
      seen.add(ship.strobes[0]!.visible);
    }
    expect(seen).toEqual(new Set([true, false]));
  });
});

describe('T-CINEMA: the window of the deep-sleep chamber', () => {
  it('has a planet that goes past it from right to left', () => {
    const chamber = createSleepChamberModel();
    chamber.setPassing(0);
    const from = chamber.passingPlanet.position.x;
    chamber.setPassing(1);
    expect(chamber.passingPlanet.position.x).toBeLessThan(from);
  });
});

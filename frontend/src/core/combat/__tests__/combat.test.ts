// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  alienAt,
  landerCenter,
  newCombatMission,
  pointInSight,
  relicAt,
  TEST_COMBAT,
  withAliens,
} from '../../../../features/support/combat-builder';
import {
  DT,
  eventsOfType,
  ground,
  inLake,
  input,
  mineralAt,
  NO_INPUT,
  parkedAt,
  run,
  stepOnce,
  withMinerals,
  withState,
} from '../../../../features/support/mission-builder';
import type { AlienSite } from '../../../content/types';
import { lineIsClear } from '../../terrain/terrain';
import { compass } from '../../tools/tools';

const FIRE = input({ fire: true });
const K = TEST_COMBAT.ALIEN_KINDS;

/** A parked lander and one alien at a given distance with a clear line. */
function facing(kind: 'sentinel' | 'carrier' | 'drone', distance = 40) {
  const base = parkedAt(newCombatMission());
  const spot = pointInSight(base, distance, true);
  const alien = alienAt(base, kind, spot.x, spot.z);
  return { state: withAliens(base, [alien]), alien };
}

describe('T-CMB: line of sight (spec 18.5)', () => {
  it('is clear over open ground and blocked by a ridge', () => {
    const state = parkedAt(newCombatMission());
    const from = landerCenter(state);
    for (const clear of [true, false]) {
      const spot = pointInSight(state, 40, clear);
      const to = { ...spot, y: ground(state, spot.x, spot.z) + TEST_COMBAT.ALIEN_CENTER_HEIGHT };
      const args = [state.params.level, state.craters] as const;
      expect(lineIsClear(...args, from, to, 2, 1.5)).toBe(clear);
      expect(lineIsClear(...args, to, from, 2, 1.5)).toBe(clear);
    }
  });

  it('ignores the ground at each end, within the margin', () => {
    const state = parkedAt(newCombatMission());
    const floor = ground(state, 0, 0);
    const from = { x: 0, y: floor + 0.2, z: 0 };
    const to = { x: 1, y: floor + 0.2, z: 0 };
    expect(lineIsClear(state.params.level, state.craters, from, to, 2, 1.5)).toBe(true);
  });
});

describe('T-CMB: alien charge and shot (spec 18.5)', () => {
  it('charges at a lander in sight, locking its center', () => {
    const { state } = facing('sentinel');
    const { state: next, events } = stepOnce(state);
    const alien = next.aliens[0]!;
    expect(alien.charge).toBeCloseTo(K.sentinel.charge, 5);
    expect(alien.lock).toEqual(landerCenter(state));
    expect(eventsOfType(events, 'AlienCharging')).toHaveLength(1);
  });

  it('does not charge out of its sight', () => {
    const base = parkedAt(newCombatMission());
    const spot = pointInSight(base, K.sentinel.sight + 5, true);
    const state = withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z)]);
    expect(stepOnce(state).state.aliens[0]!.charge).toBe(0);
  });

  it('does not charge without a clear line', () => {
    const base = parkedAt(newCombatMission());
    const spot = pointInSight(base, 40, false);
    const state = withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z)]);
    expect(run(state, NO_INPUT, 1).state.aliens[0]!.charge).toBe(0);
  });

  it('does not charge at a lander under water', () => {
    const lake = inLake(newCombatMission(), 1);
    const state = withAliens(lake, [alienAt(lake, 'sentinel', lake.lander.x + 20, lake.lander.z)]);
    expect(run(state, NO_INPUT, 1).state.aliens[0]!.charge).toBe(0);
  });

  it('hits a lander that stayed where it was locked', () => {
    const { state } = facing('sentinel');
    const { state: next, events } = run(state, NO_INPUT, K.sentinel.charge + 2 * DT);
    expect(next.hp).toBe(2);
    expect(next.invulnerable).toBeGreaterThan(1.4);
    expect(eventsOfType(events, 'Damaged')[0]?.source).toBe('alien');
    expect(eventsOfType(events, 'AlienFired')[0]?.hit).toBe(true);
  });

  it('misses a lander that moved more than the shot radius', () => {
    const { state } = facing('sentinel');
    const charging = stepOnce(state).state;
    const moved = withState(charging, {
      lander: { x: charging.lander.x + TEST_COMBAT.ALIEN_SHOT_RADIUS + 0.5 },
    });
    const { state: next, events } = run(moved, NO_INPUT, K.sentinel.charge);
    expect(next.hp).toBe(3);
    expect(eventsOfType(events, 'AlienFired')[0]?.hit).toBe(false);
  });

  it('does no harm to an invulnerable lander', () => {
    const { state } = facing('sentinel');
    const shielded = withState(state, { invulnerable: 5 });
    expect(run(shielded, NO_INPUT, K.sentinel.charge + 2 * DT).state.hp).toBe(3);
  });

  it('waits for its cooldown before the next charge', () => {
    const { state } = facing('sentinel');
    const fired = run(state, NO_INPUT, K.sentinel.charge + DT).state;
    const alien = fired.aliens[0]!;
    expect(alien.charge).toBe(0);
    expect(alien.cooldown).toBeGreaterThan(K.sentinel.cooldown - 0.1);
  });

  it('destroys the lander with its last HP', () => {
    const { state } = facing('sentinel');
    const last = withState(state, { hp: 1 });
    const { state: next, events } = run(last, NO_INPUT, K.sentinel.charge + 2 * DT);
    expect(next.phase).toBe('EXPLODING');
    expect(eventsOfType(events, 'Exploded')[0]?.cause).toBe('shot');
  });

  it('does nothing in orbit', () => {
    const { state } = facing('sentinel');
    const orbit = withState(state, { phase: 'ORBIT' });
    expect(stepOnce(orbit).state.aliens[0]!.charge).toBe(0);
  });
});

describe('T-CMB: the lander fires (spec 18.5)', () => {
  it('locks the nearest alien in sight and harms it', () => {
    const base = parkedAt(newCombatMission());
    const near = pointInSight(base, 30, true);
    const far = pointInSight(base, 40, true);
    const state = withAliens(base, [
      alienAt(base, 'carrier', far.x, far.z, { id: 'far' }),
      alienAt(base, 'carrier', near.x, near.z, { id: 'near' }),
    ]);
    const { state: next } = run(state, FIRE, 1);
    expect(next.target).toBe('near');
    expect(next.aliens.find((alien) => alien.id === 'near')!.hp).toBeCloseTo(K.carrier.hp - 2, 1);
    expect(next.aliens.find((alien) => alien.id === 'far')!.hp).toBe(K.carrier.hp);
    expect(next.laser).toBeCloseTo(state.laser - 1, 1);
    expect(next.firing).toBe(true);
  });

  it('ignores aliens beyond its range', () => {
    const base = parkedAt(newCombatMission());
    const spot = pointInSight(base, TEST_COMBAT.LASER_RANGE + 5, true);
    const state = withAliens(base, [alienAt(base, 'sentinel', spot.x, spot.z, { cooldown: 99 })]);
    const { state: next } = run(state, FIRE, 1);
    expect(next.laser).toBe(state.laser);
    expect(next.firing).toBe(false);
    expect(next.noTarget).toBe(true);
  });

  it('spends nothing with no alien at all', () => {
    const state = parkedAt(newCombatMission());
    expect(run(state, FIRE, 2).state.laser).toBe(state.laser);
  });

  it('does not fire under water', () => {
    const lake = inLake(newCombatMission(), 1);
    const alien = alienAt(lake, 'sentinel', lake.lander.x + 20, lake.lander.z);
    const state = withAliens(lake, [alien]);
    expect(run(state, FIRE, 1).state.aliens[0]!.hp).toBe(K.sentinel.hp);
  });

  it('does not fire without laser charge', () => {
    const { state } = facing('sentinel', 30);
    const empty = withState(state, { laser: 0 });
    expect(run(empty, FIRE, 1).state.aliens[0]!.hp).toBe(K.sentinel.hp);
  });

  it('digs instead of firing while parked with both held', () => {
    const { state } = facing('sentinel', 30);
    const { state: next } = run(state, input({ fire: true, laser: true }), 0.5);
    expect(next.lasing).toBe(true);
    expect(next.aliens[0]!.hp).toBe(K.sentinel.hp);
  });

  it('fires from the air', () => {
    const { state } = facing('drone', 30);
    const airborne = withState(state, {
      phase: 'DESCENT',
      lander: { parked: false, y: state.lander.y + 0.5 },
    });
    const { events } = run(airborne, FIRE, 1);
    expect(eventsOfType(events, 'AlienDestroyed')).toHaveLength(1);
  });

  it('destroys an alien and lets go of the lock', () => {
    const { state } = facing('sentinel', 30);
    const { state: next, events } = run(state, FIRE, 1.2);
    expect(next.aliens[0]!.alive).toBe(false);
    expect(next.target).toBe(null);
    expect(eventsOfType(events, 'AlienDestroyed')[0]).toMatchObject({ kind: 'sentinel' });
  });

  it('a destroyed alien never fires', () => {
    const { state } = facing('sentinel', 30);
    const dead = withAliens(state, [{ ...state.aliens[0]!, alive: false, hp: 0 }]);
    expect(run(dead, NO_INPUT, 3).state.hp).toBe(3);
  });
});

describe('T-CMB: drops (spec 18.5)', () => {
  it('a carrier drops its mineral on the ground below it', () => {
    const base = parkedAt(newCombatMission());
    const spot = pointInSight(base, 30, true);
    const held = { ...mineralAt(base, 'carried', spot.x, spot.z, 'held'), exposed: false };
    const carrier = alienAt(base, 'carrier', spot.x, spot.z, {
      drop: { kind: 'mineral', id: 'held' },
    });
    const state = withAliens(withMinerals(base, [held]), [carrier]);
    const { state: next } = run(state, FIRE, 2.2);
    const mineral = next.minerals[0]!;
    expect(next.aliens[0]!.alive).toBe(false);
    expect(mineral.exposed).toBe(true);
    expect(mineral.y).toBeCloseTo(ground(base, spot.x, spot.z) + 1.2, 5);
  });

  it('a held mineral cannot be collected while its carrier lives', () => {
    const base = parkedAt(newCombatMission());
    const held = { ...mineralAt(base, 'carried', 0, 1, 'held'), exposed: false };
    const carrier = alienAt(base, 'carrier', 0, 1, { drop: { kind: 'mineral', id: 'held' } });
    const state = withAliens(withMinerals(base, [held]), [{ ...carrier, cooldown: 99 }]);
    expect(stepOnce(state).state.minerals[0]!.collected).toBe(false);
  });

  it('the compass points at a carrier with the mineral it holds', () => {
    const base = parkedAt(newCombatMission());
    const held = { ...mineralAt(base, 'carried', 60, 0, 'held'), exposed: false };
    const carrier = alienAt(base, 'carrier', 60, 0, { drop: { kind: 'mineral', id: 'held' } });
    const state = withAliens(withMinerals(base, [held]), [carrier]);
    expect(compass(state)).toMatchObject({ kind: 'mineral', siteType: 'carried', held: true });
  });

  it('a relic drops, and is collected by contact', () => {
    const base = parkedAt(newCombatMission());
    const relic = relicAt(base, 'power_cell', 0, 1);
    const drone = alienAt(base, 'drone', 0, 20, {
      drop: { kind: 'relic', id: relic.id },
      cooldown: 99,
      hp: 0.01,
    });
    const state = withState(withAliens(base, [drone]), { relics: [relic] });
    const { state: next, events } = run(state, FIRE, 0.2);
    expect(next.relics[0]).toMatchObject({ dropped: true, collected: true });
    expect(eventsOfType(events, 'RelicCollected')[0]).toMatchObject({ relicId: 'power_cell' });
  });
});

describe('T-CMB: movement (spec 18.5)', () => {
  it('a drone circles its site above the ground', () => {
    const base = parkedAt(newCombatMission());
    const drone = alienAt(base, 'drone', 120, 0, { cooldown: 99 });
    const { state } = run(withAliens(base, [drone]), NO_INPUT, 2);
    const moved = state.aliens[0]!;
    const radius = Math.hypot(moved.x - drone.homeX, moved.z - drone.homeZ);
    expect(radius).toBeCloseTo(TEST_COMBAT.DRONE_ORBIT_RADIUS, 3);
    expect(moved.angle).toBeCloseTo(TEST_COMBAT.DRONE_ORBIT_RATE * 2, 3);
    expect(moved.y).toBeCloseTo(ground(base, moved.x, moved.z) + TEST_COMBAT.DRONE_HEIGHT, 3);
  });
});

describe('T-CMB: aliens from level data (spec 18.5, 18.6)', () => {
  const aliens: AlienSite[] = [
    { id: 'fixture.alien-1', kind: 'carrier', x: 8.39, z: 42.47, drop: { mineral: 'surface-2' } },
    { id: 'fixture.alien-2', kind: 'sentinel', x: -60, z: 20, guards: 'surface-1' },
    { id: 'fixture.alien-3', kind: 'drone', x: 60, z: -60, drop: { relic: 'power_cell' } },
    { id: 'fixture.alien-4', kind: 'interceptor', x: 10, z: 10, y: 300 },
  ];

  it('places every alien, with its height and its drop', () => {
    const state = newCombatMission({ level: { aliens } });
    expect(state.aliens.map((alien) => alien.kind)).toEqual([
      'carrier',
      'sentinel',
      'drone',
      'interceptor',
    ]);
    const [carrier, sentinel, drone, interceptor] = state.aliens;
    expect(carrier!.drop).toEqual({ kind: 'mineral', id: 'surface-2' });
    expect(sentinel!.y).toBeCloseTo(ground(state, -60, 20) + 1.5, 5);
    expect(drone!.drop).toEqual({ kind: 'relic', id: 'fixture.power_cell' });
    expect(Math.hypot(drone!.x - 60, drone!.z + 60)).toBeCloseTo(20, 5);
    expect(interceptor!.y).toBe(300);
    expect(state.aliens.every((alien) => alien.alive && alien.hp > 0)).toBe(true);
  });

  it('holds a carried mineral at its carrier, not exposed', () => {
    const state = newCombatMission({ level: { aliens } });
    const held = state.minerals.find((mineral) => mineral.id === 'surface-2')!;
    expect(held.exposed).toBe(false);
  });

  it('keeps an owned relic out of the drop', () => {
    const state = newCombatMission({ level: { aliens }, ownedRelics: ['fixture.power_cell'] });
    expect(state.relics).toEqual([]);
    expect(state.aliens[2]!.drop).toBe(null);
  });

  it('has no aliens on a level without them', () => {
    expect(newCombatMission().aliens).toEqual([]);
  });
});

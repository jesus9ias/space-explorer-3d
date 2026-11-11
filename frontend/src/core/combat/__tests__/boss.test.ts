// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  aloneWithWarlord,
  arrivedWarlord,
  hoveringBesideWarlord,
  ownedRelics,
  relicMission,
  TEST_BOSS,
  WARLORD_LEVEL_ID,
  type RelicsOwned,
} from '../../../../features/support/boss-builder';
import { TEST_COMBAT } from '../../../../features/support/combat-builder';
import {
  DT,
  eventsOfType,
  ground,
  input,
  NO_INPUT,
  run,
  stepOnce,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { frontierCargo, keyInCargo } from '../../mission/escape';
import type { MissionState } from '../../mission/types';

const FIRE = input({ fire: true });
const PRESS = input({ radarPressed: true });
const B = TEST_BOSS;

function fight(relics: RelicsOwned, distance = 30): MissionState {
  return hoveringBesideWarlord(
    aloneWithWarlord(relicMission(WARLORD_LEVEL_ID, ownedRelics(relics))),
    distance,
  );
}

const shieldDown = (state: MissionState) =>
  withState(state, { warlord: { ...state.warlord!, shieldDown: B.SHIELD_DOWN_TIME } });

/** Every mineral collected but one surface mineral, with the lander parked on it. */
function lastMineral(levelId: number): MissionState {
  const state = relicMission(levelId);
  const last = state.minerals.find((mineral) => mineral.type === 'surface')!;
  return withState(state, {
    phase: 'SURFACE',
    aliens: [],
    weather: { ...state.weather, lightning: null, meteors: null, gust: null },
    minerals: state.minerals.map((m) => ({ ...m, collected: m.id !== last.id, exposed: true })),
    lander: {
      x: last.x,
      y: ground(state, last.x, last.z),
      z: last.z,
      vx: 0,
      vy: 0,
      vz: 0,
      parked: true,
    },
  });
}

describe('the Warlord: arrival (spec 18.8)', () => {
  it('has no Warlord before ESCAPE', () => {
    expect(relicMission(WARLORD_LEVEL_ID).warlord).toBeNull();
    expect(relicMission(WARLORD_LEVEL_ID).wormholeKey).toBeNull();
  });

  it('arrives when level 24 enters ESCAPE, at the escape altitude, BOSS_DISTANCE away', () => {
    const before = lastMineral(WARLORD_LEVEL_ID);
    const { state, events } = stepOnce(before);
    expect(state.phase).toBe('ESCAPE');
    expect(eventsOfType(events, 'BossArrived')).toHaveLength(1);
    const boss = state.warlord!;
    const { lander } = state;
    expect(Math.hypot(boss.x - lander.x, boss.z - lander.z)).toBeCloseTo(B.BOSS_DISTANCE, 6);
    // Along the line from the landing point through the lander.
    const out = Math.hypot(lander.x, lander.z);
    expect(Math.hypot(boss.x, boss.z)).toBeCloseTo(out + B.BOSS_DISTANCE, 6);
    expect(boss.y).toBeCloseTo(C.START_ALTITUDE, 6);
    expect(boss.arriving).toBeCloseTo(B.BOSS_ARRIVAL_TIME, 6);
    expect(boss.hp).toBe(B.BOSS_HP);
    expect(boss.shieldDown).toBe(0);
  });

  it('never arrives on another level', () => {
    const { state, events } = stepOnce(lastMineral(23));
    expect(state.phase).toBe('ESCAPE');
    expect(eventsOfType(events, 'BossArrived')).toHaveLength(0);
    expect(state.warlord).toBeNull();
  });

  it('descends straight down over BOSS_ARRIVAL_TIME, without firing', () => {
    const arrived = stepOnce(lastMineral(WARLORD_LEVEL_ID)).state;
    const { x, z } = arrived.warlord!;
    const halfway = run(arrived, NO_INPUT, B.BOSS_ARRIVAL_TIME / 2);
    expect(halfway.state.warlord!.x).toBe(x);
    expect(halfway.state.warlord!.z).toBe(z);
    const floor = ground(arrived, x, z) + B.BOSS_ALTITUDE;
    expect(halfway.state.warlord!.y).toBeLessThan(C.START_ALTITUDE);
    expect(halfway.state.warlord!.y).toBeGreaterThan(floor);
    const down = run(halfway.state, NO_INPUT, B.BOSS_ARRIVAL_TIME / 2);
    expect(down.state.warlord!.arriving).toBe(0);
    expect(down.state.warlord!.y).toBeCloseTo(floor, 6);
    expect(eventsOfType([...halfway.events, ...down.events], 'BossCharging')).toHaveLength(0);
  });

  it('releases BOSS_DRONES drones over the lander when it arrives, which drop nothing', () => {
    const { state } = stepOnce(lastMineral(WARLORD_LEVEL_ID));
    const drones = state.aliens.filter((alien) => alien.kind === 'drone');
    expect(drones).toHaveLength(B.BOSS_DRONES);
    for (const drone of drones) {
      expect([drone.homeX, drone.homeZ]).toEqual([state.lander.x, state.lander.z]);
      expect(drone.drop).toBeNull();
    }
  });
});

describe('the Warlord: movement', () => {
  it('closes in on a lander farther than BOSS_DISTANCE, at up to BOSS_SPEED', () => {
    const near = fight({});
    const far = withState(near, {
      warlord: { ...near.warlord!, x: near.warlord!.x * 4, z: near.warlord!.z * 4 },
    });
    const after = run(far, NO_INPUT, 1).state;
    // Xaugora's wind moves the lander too, so this measures the Warlord's own path.
    const moved = Math.hypot(after.warlord!.x - far.warlord!.x, after.warlord!.z - far.warlord!.z);
    expect(moved).toBeCloseTo(B.BOSS_SPEED, 1);
  });

  it('never backs away from a lander closer than BOSS_DISTANCE', () => {
    const near = fight({});
    const after = run(near, NO_INPUT, 1).state;
    expect([after.warlord!.x, after.warlord!.z]).toEqual([near.warlord!.x, near.warlord!.z]);
  });
});

describe('the Warlord: shield and disruptor', () => {
  it('stays up without the three shards, and says how many are owned', () => {
    const { state, events } = stepOnce(fight({ shards: 2, lens: true }), PRESS);
    expect(state.warlord!.shieldDown).toBe(0);
    expect(eventsOfType(events, 'DisruptorIncomplete')).toEqual([
      { type: 'DisruptorIncomplete', shards: 2 },
    ]);
  });

  it('comes down for SHIELD_DOWN_TIME with the three shards, then rises', () => {
    const { state, events } = stepOnce(fight({ shards: 3 }), PRESS);
    expect(eventsOfType(events, 'ShieldDown')).toHaveLength(1);
    expect(state.warlord!.shieldDown).toBeCloseTo(B.SHIELD_DOWN_TIME, 9);
    const later = run(state, NO_INPUT, B.SHIELD_DOWN_TIME);
    expect(later.state.warlord!.shieldDown).toBe(0);
    expect(eventsOfType(later.events, 'ShieldUp')).toHaveLength(1);
    expect(later.state.warlord!.disruptorCooldown).toBeGreaterThan(0);
  });

  it('needs DISRUPTOR_COOLDOWN after the shield rises before it works again', () => {
    const down = stepOnce(fight({ shards: 3 }), PRESS).state;
    const up = run(down, NO_INPUT, B.SHIELD_DOWN_TIME).state;
    expect(eventsOfType(stepOnce(up, PRESS).events, 'ShieldDown')).toHaveLength(0);
    const ready = run(up, NO_INPUT, B.DISRUPTOR_COOLDOWN).state;
    expect(eventsOfType(stepOnce(ready, PRESS).events, 'ShieldDown')).toHaveLength(1);
  });

  it('does nothing out of DISRUPTOR_RANGE', () => {
    const far = fight({ shards: 3 }, B.DISRUPTOR_RANGE + 5);
    const { events } = stepOnce(far, PRESS);
    expect(eventsOfType(events, 'ShieldDown')).toHaveLength(0);
    expect(eventsOfType(events, 'DisruptorIncomplete')).toHaveLength(0);
  });

  it('still pulses the radar', () => {
    const { events } = stepOnce(fight({ shards: 3 }), PRESS);
    expect(eventsOfType(events, 'RadarPulse')).toHaveLength(1);
  });
});

describe('the Warlord: armor and laser', () => {
  it('takes nothing while the shield is up, and the beam still spends charge', () => {
    const start = fight({ shards: 3, lens: true });
    const { state } = run(start, FIRE, 1);
    expect(state.target).toBe('warlord');
    expect(state.warlord!.hp).toBe(B.BOSS_HP);
    expect(state.laser).toBeLessThan(start.laser);
  });

  it('scatters the beam without the lens', () => {
    const { state } = run(shieldDown(fight({ shards: 3 })), FIRE, 1);
    expect(state.warlord!.hp).toBe(B.BOSS_HP);
    expect(state.warlord!.scattering).toBe(true);
    expect(run(state, NO_INPUT, DT).state.warlord!.scattering).toBe(false);
  });

  it('loses LASER_DPS per second with the lens and the shield down', () => {
    const { state } = run(shieldDown(fight({ shards: 3, lens: true })), FIRE, 1);
    expect(B.BOSS_HP - state.warlord!.hp).toBeCloseTo(TEST_COMBAT.LASER_DPS, 6);
  });

  it('is hit by the laser up to BOSS_RADIUS beyond LASER_RANGE from its center', () => {
    const edge = TEST_COMBAT.LASER_RANGE + B.BOSS_RADIUS - 1;
    const { state } = run(shieldDown(fight({ shards: 3, lens: true }, edge)), FIRE, 0.5);
    expect(state.warlord!.hp).toBeLessThan(B.BOSS_HP);
  });
});

describe('the Warlord: volleys', () => {
  const ready = (state: MissionState) =>
    withState(state, { warlord: { ...state.warlord!, cooldown: 0 } });

  it('locks BOSS_VOLLEY points across its line of sight when the lander does not move sideways', () => {
    // Parked, so that neither gravity nor Xaugora's wind moves it sideways.
    const base = ready(fight({}));
    const parked = withState(base, {
      lander: { y: ground(base, 0, 0), vx: 0, vy: 0, vz: 0, parked: true },
    });
    const { state, events } = stepOnce(parked);
    expect(eventsOfType(events, 'BossCharging')).toHaveLength(1);
    const locks = state.warlord!.locks!;
    expect(locks).toHaveLength(B.BOSS_VOLLEY);
    const center = { x: state.lander.x, z: state.lander.z };
    const spreads = locks.map((lock) => Math.hypot(lock.x - center.x, lock.z - center.z));
    expect(spreads.sort((a, b) => a - b)).toEqual([
      0,
      expect.closeTo(B.BOSS_SPREAD, 6),
      expect.closeTo(B.BOSS_SPREAD, 6),
    ]);
    const toBoss = { x: state.warlord!.x - center.x, z: state.warlord!.z - center.z };
    for (const lock of locks) {
      const dot = (lock.x - center.x) * toBoss.x + (lock.z - center.z) * toBoss.z;
      expect(Math.abs(dot)).toBeLessThan(1e-6);
    }
  });

  it('hits a lander that stays at a locked point, after BOSS_CHARGE', () => {
    const start = ready(fight({}));
    const { state, events } = run(start, input({ thrust: false }), B.BOSS_CHARGE + 2 * DT);
    const fired = eventsOfType(events, 'BossFired');
    expect(fired).toHaveLength(1);
    // A falling lander leaves its lock by more than ALIEN_SHOT_RADIUS, so this checks the timing.
    expect(fired[0]!.at).toHaveLength(B.BOSS_VOLLEY);
    expect(state.warlord!.cooldown).toBeGreaterThan(0);
  });

  it('costs 1 HP on a hit, or a deflector charge', () => {
    const base = ready(fight({}));
    const center = {
      x: base.lander.x,
      y: base.lander.y + C.LANDER_CENTER_HEIGHT,
      z: base.lander.z,
    };
    const aimed = withState(base, {
      warlord: { ...base.warlord!, cooldown: 99, charge: DT / 2, locks: [center] },
      lander: { vy: 0 },
    });
    const hit = stepOnce(aimed);
    expect(eventsOfType(hit.events, 'BossFired')[0]!.hit).toBe(true);
    expect(hit.state.hp).toBe(base.hp - 1);
    const shielded = stepOnce(withState(aimed, { deflectorCharges: 1 }));
    expect(shielded.state.hp).toBe(base.hp);
    expect(eventsOfType(shielded.events, 'DeflectorAbsorbed')).toHaveLength(1);
  });

  it('fires every BOSS_COOLDOWN, or BOSS_COOLDOWN_ENRAGED below half its HP', () => {
    const calm = ready(fight({}));
    const fired = run(calm, NO_INPUT, B.BOSS_CHARGE + DT).state;
    expect(fired.warlord!.cooldown).toBeCloseTo(B.BOSS_COOLDOWN, 1);
    const angry = withState(calm, { warlord: { ...calm.warlord!, enraged: true } });
    const enraged = run(angry, NO_INPUT, B.BOSS_CHARGE + DT).state;
    expect(enraged.warlord!.cooldown).toBeCloseTo(B.BOSS_COOLDOWN_ENRAGED, 1);
  });

  it('becomes enraged below half its HP, and releases BOSS_DRONES more drones', () => {
    const start = shieldDown(fight({ shards: 3, lens: true }));
    const wounded = withState(start, { warlord: { ...start.warlord!, hp: B.BOSS_HP / 2 + 0.01 } });
    const { state } = run(wounded, FIRE, 0.1);
    expect(state.warlord!.enraged).toBe(true);
    expect(state.aliens.filter((alien) => alien.kind === 'drone')).toHaveLength(B.BOSS_DRONES);
  });
});

describe('the Warlord: defeat and the key', () => {
  const dying = () => {
    const start = shieldDown(fight({ shards: 3, lens: true }));
    return withState(start, { warlord: { ...start.warlord!, hp: 0.01 } });
  };

  it('falls at 0 HP and drops the key on the ground below', () => {
    const { state, events } = stepOnce(dying(), FIRE);
    expect(eventsOfType(events, 'BossDefeated')).toHaveLength(1);
    expect(state.warlord!.alive).toBe(false);
    const key = state.wormholeKey!;
    expect([key.x, key.z]).toEqual([state.warlord!.x, state.warlord!.z]);
    expect(key.y).toBeCloseTo(ground(state, key.x, key.z) + C.CRYSTAL_HEIGHT, 9);
    expect(keyInCargo(state)).toBe(false);
  });

  it('stops acting once fallen', () => {
    const fallen = stepOnce(dying(), FIRE).state;
    const later = run(
      withState(fallen, { warlord: { ...fallen.warlord!, cooldown: 0 } }),
      NO_INPUT,
      3,
    );
    expect(eventsOfType(later.events, 'BossCharging')).toHaveLength(0);
  });

  it('is collected by contact, and goes to cargo', () => {
    const fallen = stepOnce(dying(), FIRE).state;
    const key = fallen.wormholeKey!;
    const onKey = withState(fallen, {
      lander: {
        x: key.x,
        y: ground(fallen, key.x, key.z),
        z: key.z,
        vx: 0,
        vy: 0,
        vz: 0,
        parked: true,
      },
    });
    const { state, events } = stepOnce(onKey);
    expect(eventsOfType(events, 'KeyCollected')).toHaveLength(1);
    expect(keyInCargo(state)).toBe(true);
    expect(frontierCargo(state).wormholeKey).toBe(true);
  });

  it('has no key on a level without the Warlord', () => {
    expect(frontierCargo(relicMission(23)).wormholeKey).toBeUndefined();
    expect(frontierCargo(relicMission(WARLORD_LEVEL_ID)).wormholeKey).toBe(false);
  });
});

describe('power cells (spec 18.6)', () => {
  it('add POWER_CELL_LASER seconds each on level 24', () => {
    const plain = relicMission(WARLORD_LEVEL_ID);
    const charged = relicMission(WARLORD_LEVEL_ID, ownedRelics({ cells: 7 }));
    expect(charged.laser - plain.laser).toBe(7 * TEST_COMBAT.POWER_CELL_LASER);
  });

  it('a Warlord placed by hand starts with its full HP', () => {
    expect(arrivedWarlord(0, 0, 0).hp).toBe(B.BOSS_HP);
  });
});

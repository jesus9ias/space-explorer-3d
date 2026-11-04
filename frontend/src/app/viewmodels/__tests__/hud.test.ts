// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  ground,
  inAir,
  inLake,
  mineralAt,
  newMission,
  parkedAt,
  withMinerals,
  withState,
} from '../../../../features/support/mission-builder';
import { TEST_CONSTANTS as C } from '../../../../features/support/test-constants';
import { hudView, messageForEvent, type HudExtras } from '../hud';

const calm = () => newMission({ level: { wind: 0 } });
const extras: HudExtras = { message: null, damageCount: 0, laserHeld: false };

describe('T-VM: hudView, always', () => {
  it('shows HP, the maximum and shield charges', () => {
    const view = hudView(
      withState(newMission({ params: { hp: 4, shieldCharges: 2 } }), { hp: 3 }),
      extras,
    );
    expect(view).toMatchObject({ hp: 3, maxHp: 4, shieldCharges: 2 });
  });

  it('shows the planet and phase', () => {
    const view = hudView(newMission(), extras);
    expect(view.planetName).toBe('Fixture');
    expect(view.phase).toBe('DEPARTURE');
  });

  it('passes the damage count on for the flash', () => {
    expect(hudView(newMission(), { ...extras, damageCount: 3 }).damageCount).toBe(3);
  });
});

describe('T-VM: hudView, orbit', () => {
  const inOrbit = (fraction: number, boosting = false) => {
    const state = withState(newMission(), { phase: 'ORBIT', boosting });
    return withState(state, {
      orbit: { ...state.orbit, distance: state.orbit.goal * fraction },
    });
  };

  it('shows the percent of distance covered and the boost state', () => {
    expect(hudView(inOrbit(0.25, true), extras).orbit).toEqual({
      progressPercent: 25,
      boosting: true,
    });
  });

  it('has no planet gauges', () => {
    expect(hudView(inOrbit(0.25), extras).planet).toBe(null);
  });
});

describe('T-VM: hudView, planet', () => {
  it('has no orbit gauge', () => {
    expect(hudView(inAir(calm()), extras).orbit).toBe(null);
  });

  it('shows the altitude above the ground and the vertical speed', () => {
    const state = withState(inAir(calm(), 120), { lander: { vy: -7 } });
    expect(hudView(state, extras).planet).toMatchObject({
      altitude: 120,
      verticalSpeed: -7,
    });
  });

  it('shows the impact speed and whether it is safe', () => {
    const safe = withState(inAir(calm()), { lander: { vy: -8 } });
    expect(hudView(safe, extras).planet).toMatchObject({
      impactSpeed: 8,
      safeImpact: C.SAFE_IMPACT,
      impactSafe: true,
    });
    const unsafe = withState(inAir(calm()), { lander: { vy: -11 } });
    expect(hudView(unsafe, extras).planet?.impactSafe).toBe(false);
  });

  it('shows gravity and the propulsion for where the lander is', () => {
    const view = hudView(inAir(newMission({ level: { gravity: 1.3, wind: 0 } })), extras);
    expect(view.planet).toMatchObject({ gravity: 1.3, propulsion: 'thrusters' });
    expect(hudView(inLake(calm()), extras).planet?.propulsion).toBe('turbines');
  });

  it('shows fuel of the effective maximum, with an escape reserve mark', () => {
    const state = withState(inAir(calm()), { fuel: 25 });
    const planet = hudView(state, extras).planet;
    expect(planet?.fuelPercent).toBe(25);
    expect(planet?.fuelReservePercent).toBeGreaterThan(0);
    expect(planet?.fuelReservePercent).toBeLessThan(100);
  });

  it('shows battery and laser only when the tool is available', () => {
    const planet = hudView(withState(inAir(calm()), { battery: 50, laser: 3 }), extras).planet;
    expect(planet).toMatchObject({ batteryPercent: 50, laserPercent: 50 });

    const none = newMission({ level: { wind: 0, tools: [], battery: 0, laser: 0 } });
    expect(hudView(inAir(none), extras).planet).toMatchObject({
      batteryPercent: null,
      laserPercent: null,
    });
  });

  it('shows the wind only while airborne and out of water', () => {
    const windy = newMission({ level: { wind: 8 } });
    const air = withState(inAir(windy), { wind: { x: 0, z: 3 } });
    expect(hudView(air, extras).planet?.wind).toEqual({ strength: 3, angleDegrees: 90 });
    expect(hudView(parkedAt(windy), extras).planet?.wind).toBe(null);
    expect(hudView(inLake(windy), extras).planet?.wind).toBe(null);
  });

  it('shows the compass with an arrow angle', () => {
    const state = parkedAt(calm());
    const start = withMinerals(state, [mineralAt(state, 'surface', 0, 40)]);
    expect(hudView(start, extras).planet?.compass).toEqual({
      kind: 'mineral',
      siteType: 'surface',
      distance: 40,
      angleDegrees: 90,
    });
    const hidden = withMinerals(state, [mineralAt(state, 'buried', 0, 40)]);
    expect(hudView(hidden, extras).planet?.compass).toEqual({ kind: 'use-radar' });
  });

  it('shows the mineral count and the cargo items', () => {
    const state = inAir(calm());
    const mined = withState(state, {
      minerals: state.minerals.map((mineral, i) => ({ ...mineral, collected: i === 0 })),
      items: [
        {
          id: 'i',
          moduleId: 'gyro',
          type: 'surface',
          requires: [],
          x: 0,
          y: 0,
          z: 0,
          exposed: true,
          collected: true,
          beaconTime: 0,
        },
      ],
    });
    expect(hudView(mined, extras).planet).toMatchObject({
      mineralsCollected: 1,
      mineralsTotal: 4,
      cargoItems: 1,
    });
  });
});

describe('T-VM: screen effects', () => {
  it('tints below the tint line', () => {
    const state = inLake(calm());
    const sea = state.params.level.seaLevel * state.params.level.amp;
    const at = (y: number) => hudView(withState(state, { lander: { y } }), extras).underwater;
    expect(at(sea - 1.6)).toBe(true);
    expect(at(sea - 1.4)).toBe(false);
  });

  it('never tints in orbit', () => {
    const state = withState(calm(), { phase: 'ORBIT', lander: { y: -30 } });
    expect(hudView(state, extras).underwater).toBe(false);
  });

  it('fades during ENTRY', () => {
    expect(hudView(inAir(calm(), 500, 'ENTRY'), extras).entryFading).toBe(true);
    expect(hudView(inAir(calm(), 500, 'DESCENT'), extras).entryFading).toBe(false);
  });
});

describe('T-VM: prompts', () => {
  const prompt = (state: Parameters<typeof hudView>[0], more: Partial<HudExtras> = {}) =>
    hudView(state, { ...extras, ...more }).prompt;

  it('prefers a timed message', () => {
    const message = { key: 'cannotDrive', params: {} };
    expect(prompt(inAir(calm()), { message })).toEqual(message);
  });

  it('asks to brake while falling', () => {
    expect(prompt(inAir(calm()))?.key).toBe('brake');
  });

  it('explains the turbines underwater', () => {
    expect(prompt(inLake(calm()))?.key).toBe('turbines');
  });

  it('says to land first when the laser is held in the air', () => {
    expect(prompt(inAir(calm()), { laserHeld: true })?.key).toBe('landFirst');
  });

  it('offers to hop when parked', () => {
    const state = parkedAt(calm());
    const known = withMinerals(state, [mineralAt(state, 'surface', 60, 0)]);
    expect(prompt(known)?.key).toBe('hop');
  });

  it('mentions the radar when a buried mineral is still unknown', () => {
    const state = parkedAt(calm());
    const hidden = withMinerals(state, [mineralAt(state, 'buried', 60, 0)]);
    expect(prompt(hidden)?.key).toBe('hopRadar');
  });

  it('asks to dig on a detected mineral', () => {
    const state = parkedAt(calm());
    const detected = { ...mineralAt(state, 'buried', 2, 0), detected: true };
    expect(prompt(withMinerals(state, [detected]))?.key).toBe('dig');
  });

  it('says when the mission cannot be won because the laser is empty', () => {
    const state = withState(parkedAt(calm()), { laser: 0 });
    const hidden = withMinerals(state, [mineralAt(state, 'buried', 60, 0)]);
    expect(prompt(hidden)?.key).toBe('laserDepleted');
  });

  it('asks to hold Space to escape, then counts the metres', () => {
    const state = parkedAt(calm());
    expect(prompt(withState(state, { phase: 'ESCAPE' }))?.key).toBe('escapeHold');
    const flying = withState(inAir(state, 100, 'ESCAPE'), {
      lander: { y: C.START_ALTITUDE - 42.5 },
    });
    expect(prompt(flying)).toEqual({ key: 'escapeClimb', params: { metres: 43 } });
    expect(ground(state, 0, 0)).toBeLessThan(C.START_ALTITUDE);
  });

  it('gives the orbit controls in orbit and nothing during entry', () => {
    expect(prompt(withState(calm(), { phase: 'ORBIT' }))?.key).toBe('orbitControls');
    expect(prompt(inAir(calm(), 500, 'ENTRY'))).toBe(null);
  });

  it('shows nothing once the lander explodes', () => {
    expect(prompt(withState(calm(), { phase: 'EXPLODING' }))).toBe(null);
  });
});

describe('T-VM: messageForEvent', () => {
  it.each([
    [{ type: 'CannotDrive' } as const, 'cannotDrive', {}],
    [{ type: 'MineralExposed', id: 'a' } as const, 'mineralExposed', {}],
    [{ type: 'MineralCollected', id: 'a', siteType: 'surface' } as const, 'mineralCollected', {}],
    [{ type: 'ItemCollected', id: 'a', moduleId: 'gyro' } as const, 'itemCollected', {}],
    [{ type: 'EscapeWarning', metresLeft: 80 } as const, 'earlyEscape', { metres: 80 }],
    [{ type: 'RadarPulse', result: 'found', count: 1 } as const, 'radarFound', {}],
    [{ type: 'RadarPulse', result: 'no-signal' } as const, 'radarNoSignal', {}],
    [
      { type: 'RadarPulse', result: 'distance', distance: 90 } as const,
      'radarDistance',
      { metres: 90 },
    ],
  ])('%o shows %s', (event, key, params) => {
    expect(messageForEvent(event)).toMatchObject({ key, params });
  });

  it('ignores events with no message', () => {
    expect(messageForEvent({ type: 'LiftedOff' })).toBe(null);
  });

  it('gives each message a duration', () => {
    expect(messageForEvent({ type: 'CannotDrive' })?.seconds).toBeGreaterThan(0);
  });
});

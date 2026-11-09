// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_COMBAT } from '../../../features/support/combat-builder';
import { inAir, parkedAt } from '../../../features/support/mission-builder';
import {
  newWeatherMission,
  warningAt,
  withWeather,
} from '../../../features/support/weather-builder';
import { CUE_IDS } from '../../content/audio';
import type { GameEvent } from '../../core/mission/events';
import { cuesFor } from '../audio/cues';
import { hudView, messageForEvent } from '../viewmodels/hud';

const W = TEST_COMBAT;
const EXTRAS = { message: null, damageCount: 0, laserHeld: false };

const ids = (events: GameEvent[]) =>
  cuesFor(events, parkedAt(newWeatherMission(undefined))).cues.map((cue) => cue.id);

describe('T-AUDIO: weather sounds (spec 18.11)', () => {
  it('has the new cues in the catalog', () => {
    for (const id of ['lightning_warning', 'thunder', 'engine_fault', 'meteor_impact']) {
      expect(CUE_IDS).toContain(id);
    }
  });

  it('plays a sound for each weather event', () => {
    expect(ids([{ type: 'StrikeWarning', kind: 'lightning', x: 0, z: 0 }])).toEqual([
      'lightning_warning',
    ]);
    expect(ids([{ type: 'StrikeWarning', kind: 'meteor', x: 0, z: 0 }])).toEqual([
      'lightning_warning',
    ]);
    expect(ids([{ type: 'LightningStrike', x: 0, z: 0, hit: false }])).toEqual(['thunder']);
    expect(ids([{ type: 'EngineFault' }])).toEqual(['engine_fault']);
    expect(ids([{ type: 'MeteorImpact', x: 0, z: 0, hit: false }])).toEqual(['meteor_impact']);
  });
});

describe('T-HUD: weather messages (spec 18.11)', () => {
  it('announces an engine fault and an incoming bolt', () => {
    expect(messageForEvent({ type: 'EngineFault' })?.key).toBe('engineFault');
    expect(messageForEvent({ type: 'StrikeWarning', kind: 'lightning', x: 0, z: 0 })?.key).toBe(
      'lightningIncoming',
    );
    // A meteor has the HUD warning, and only lightning has a prompt (spec 18.11).
    expect(messageForEvent({ type: 'StrikeWarning', kind: 'meteor', x: 0, z: 0 })).toBeNull();
  });
});

describe('T-HUD: weather view (spec 18.11)', () => {
  it('shows the fault seconds left', () => {
    const faulty = withWeather(parkedAt(newWeatherMission(undefined)), { faultTime: 3.4 });
    const view = hudView(faulty, EXTRAS);
    expect(view.planet?.weather?.faultSeconds).toBe(4);
  });

  it('shows the direction and distance of the next strike', () => {
    const state = parkedAt(newWeatherMission({ lightning: { interval: [10, 16] } }));
    const warned = withWeather(state, {
      lightning: { nextIn: 999, warning: warningAt(state.lander.x + 12, state.lander.z, 1) },
    });
    const strike = hudView(warned, EXTRAS).planet?.weather?.strike;
    expect(strike).toEqual({ kind: 'lightning', distance: 12, angleDegrees: 0 });
  });

  it('is empty under clear skies', () => {
    const clear = inAir(newWeatherMission(undefined));
    const view = hudView(clear, EXTRAS);
    expect(view.planet?.weather?.faultSeconds ?? null).toBeNull();
    expect(view.planet?.weather?.strike ?? null).toBeNull();
  });

  it('warns of a meteor too', () => {
    const state = parkedAt(newWeatherMission({ meteors: { interval: [10, 16] } }));
    const warned = withWeather(state, {
      meteors: { nextIn: 999, warning: warningAt(state.lander.x, state.lander.z + 8, 1) },
    });
    const strike = hudView(warned, EXTRAS).planet?.weather?.strike;
    expect(strike).toEqual({ kind: 'meteor', distance: 8, angleDegrees: 90 });
  });
});

describe('T-WEA: the fault factor in the view (spec 18.4)', () => {
  it('rounds the seconds up, so 0.2 s still reads as 1', () => {
    const faulty = withWeather(parkedAt(newWeatherMission(undefined)), { faultTime: 0.2 });
    expect(hudView(faulty, EXTRAS).planet?.weather?.faultSeconds).toBe(1);
  });

  it('hides the fault at exactly zero', () => {
    const sound = withWeather(parkedAt(newWeatherMission(undefined)), { faultTime: 0 });
    expect(hudView(sound, EXTRAS).planet?.weather?.faultSeconds ?? null).toBeNull();
    expect(W.ENGINE_FAULT_TIME).toBe(6);
  });
});

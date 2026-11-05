import { strict as assert } from 'node:assert';
import { Given, Then, When } from '@cucumber/cucumber';
import { cuesFor, NEW_CUE_MEMORY, type AudioFrame } from '../../../src/app/audio/cues';
import { TRACK_IDS } from '../../../src/content/audio';
import { LEVELS } from '../../../src/content/levels';
import type { GameEvent } from '../../../src/core/mission/events';
import { createNewSave } from '../../../src/meta/save';
import {
  DT,
  inAir,
  inLake,
  input,
  justAboveGround,
  newMission,
  NO_INPUT,
  parkedAt,
  runUntil,
  stepOnce,
  withState,
} from '../../support/mission-builder';
import type { SimWorld } from './world';

interface AudioWorld extends SimWorld {
  frame?: AudioFrame;
  warnings?: number;
}

const EVENTS: Record<string, GameEvent> = {
  'collision with asteroid': { type: 'Damaged', source: 'asteroid', hp: 2 },
  'shield absorbs a hit': { type: 'ShieldAbsorbed', source: 'asteroid', charges: 0 },
  exploded: { type: 'Exploded', cause: 'collision' },
  'soft landing': { type: 'Landed', impact: 1, hard: false },
  'hard landing': { type: 'Landed', impact: 9, hard: true },
  'lifted off': { type: 'LiftedOff' },
  submerged: { type: 'Submerged' },
  surfaced: { type: 'Surfaced' },
  'mineral collected': { type: 'MineralCollected', id: 'a', siteType: 'surface' },
  'mineral exposed': { type: 'MineralExposed', id: 'a' },
  'radar pulse': { type: 'RadarPulse', result: 'no-signal' },
};

const THRUST = input({ thrust: true });
const LASER = input({ laser: true });

/** One step with this input, then what the audio asks for. */
function playing(world: AudioWorld, state: typeof world.state, frame = NO_INPUT): void {
  const result = stepOnce(state, frame);
  world.begin(result.state);
  world.frame = cuesFor(result.events, result.state);
}

const loopsOf = (world: AudioWorld) => Object.keys(world.frame!.loops);

When(/^the event (.+) happens$/, function (this: AudioWorld, name: string) {
  const event = EVENTS[name];
  assert.ok(event, `No event named "${name}"`);
  this.frame = cuesFor([event], newMission());
});

Then('the cue {string} is requested', function (this: AudioWorld, cue: string) {
  assert.ok(this.frame!.cues.some((requested) => requested.id === cue));
});

Given('a mission where thrusters are firing', function (this: AudioWorld) {
  playing(this, inAir(newMission()), THRUST);
});

Given('a mission where turbines are running', function (this: AudioWorld) {
  const state = newMission({ unlockedTools: ['turbines'] });
  playing(this, inLake(state, 5), THRUST);
});

Given('a mission where the laser is firing', function (this: AudioWorld) {
  playing(this, parkedAt(newMission({ unlockedTools: ['laser'] })), LASER);
});

Given('a mission where the lander is underwater', function (this: AudioWorld) {
  playing(this, inLake(newMission(), 5));
});

Then('the loop {string} is active', function (this: AudioWorld, loop: string) {
  assert.ok(loopsOf(this).includes(loop), `Active loops: ${loopsOf(this).join(', ')}`);
});

Given('the thrusters are firing', function (this: AudioWorld) {
  playing(this, inAir(newMission()), THRUST);
  assert.ok(loopsOf(this).includes('thrusters'));
});

When('the player releases Space', function (this: AudioWorld) {
  playing(this, this.state, NO_INPUT);
});

Then('the thrusters loop is not active', function (this: AudioWorld) {
  assert.ok(!loopsOf(this).includes('thrusters'));
});

Given('the thrusters and wind loops are active', function (this: AudioWorld) {
  playing(this, inAir(newMission()), THRUST);
  assert.ok(loopsOf(this).includes('thrusters'));
  assert.ok(loopsOf(this).includes('wind'));
  // "When the lander explodes" is shared with the achievements, and only writes the save.
  this.save = createNewSave({ language: 'en', theme: 'dark' });
});

Then('no loop is active', function (this: AudioWorld) {
  // So the explosion that the shared step recorded in the save is played here in the mission.
  const falling = withState(justAboveGround(this.state, -50), { hp: 1 });
  const { state, events } = runUntil(falling, NO_INPUT, (now) => now.phase === 'EXPLODING', 1);
  assert.equal(state.phase, 'EXPLODING');
  this.frame = cuesFor(events, state);
  assert.deepEqual(this.frame.loops, {});
});

Then('the explosion cue is requested', function (this: AudioWorld) {
  assert.ok(this.frame!.cues.some((cue) => cue.id === 'explosion'));
});

Given('fuel is low', function (this: AudioWorld) {
  const mission = newMission();
  this.begin(withState(inAir(mission, 300), { fuel: mission.params.fuel * 0.05 }));
});

When('{int} seconds pass', function (this: AudioWorld, seconds: number) {
  let memory = NEW_CUE_MEMORY;
  let state = this.state;
  this.warnings = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const result = stepOnce(state);
    state = result.state;
    const frame = cuesFor(result.events, state, memory);
    memory = frame.memory;
    this.warnings += frame.cues.filter((cue) => cue.id === 'warning').length;
  }
});

Then('the warning cue is requested at most once', function (this: AudioWorld) {
  assert.equal(this.warnings, 1);
});

Then('every level names a track that exists in the catalog', function () {
  for (const level of LEVELS) assert.ok(TRACK_IDS.includes(level.music), level.name);
});

Then('at least {int} different tracks are used across the 12 levels', function (minimum: number) {
  assert.equal(LEVELS.length, 12);
  assert.ok(new Set(LEVELS.map((level) => level.music)).size >= minimum);
});

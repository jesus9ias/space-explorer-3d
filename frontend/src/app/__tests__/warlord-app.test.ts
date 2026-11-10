// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  aloneWithWarlord,
  hoveringBesideWarlord,
  ownedRelics,
  relicMission,
  TEST_BOSS,
  WARLORD_LEVEL_ID,
} from '../../../features/support/boss-builder';
import { withState } from '../../../features/support/mission-builder';
import { CUE_IDS, TRACK_IDS } from '../../content/audio';
import { levelById } from '../../content/levels';
import { COMBAT, CONSTANTS } from '../../core/constants';
import type { GameEvent } from '../../core/mission/events';
import type { MissionState } from '../../core/mission/types';
import { createNewSave, type Save } from '../../meta/save';
import { cuesFor } from '../audio/cues';
import { createMissionAudio, type MissionAudioOutput } from '../audio/mission-audio';
import { hudView, messageForEvent, type HudExtras } from '../viewmodels/hud';
import { briefingView, levelCards } from '../viewmodels/levels';
import { resourcesWithLoadout } from '../viewmodels/storage';
import { resultView } from '../viewmodels/result';

const extras: HudExtras = { message: null, damageCount: 0, laserHeld: false };
const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

const fight = (relics = ownedRelics({ shards: 3, lens: true })): MissionState =>
  hoveringBesideWarlord(aloneWithWarlord(relicMission(WARLORD_LEVEL_ID, relics)), 30);

describe('T-VM: the Warlord on the HUD (spec 18.11)', () => {
  it('shows no Warlord before it arrives', () => {
    expect(hudView(relicMission(WARLORD_LEVEL_ID), extras).planet).toBeNull();
    const parked = withState(relicMission(WARLORD_LEVEL_ID), { phase: 'SURFACE' });
    expect(hudView(parked, extras).planet?.combat?.warlord).toBeUndefined();
  });

  it('shows its HP bar and its shield once it has arrived', () => {
    const state = fight();
    const half = withState(state, {
      warlord: { ...state.warlord!, hp: TEST_BOSS.BOSS_HP / 2, shieldDown: 5.2 },
    });
    expect(hudView(state, extras).planet?.combat?.warlord).toEqual({
      hpPercent: 100,
      shield: 'up',
    });
    expect(hudView(half, extras).planet?.combat?.warlord).toEqual({
      hpPercent: 50,
      shield: 'down',
      shieldSeconds: 6,
    });
  });

  it('hides the bar once it has fallen', () => {
    const state = fight();
    const fallen = withState(state, { warlord: { ...state.warlord!, alive: false, hp: 0 } });
    expect(hudView(fallen, extras).planet?.combat?.warlord).toBeUndefined();
  });

  it('says that Q works the disruptor in its range, with the shield up and the shards', () => {
    expect(hudView(fight(), extras).prompt?.key).toBe('disruptor');
    const noShards = fight(ownedRelics({ shards: 2, lens: true }));
    expect(hudView(noShards, extras).prompt?.key).not.toBe('disruptor');
  });

  it('says that the beam scatters', () => {
    const state = fight();
    const scattering = withState(state, {
      warlord: { ...state.warlord!, shieldDown: 4, scattering: true },
    });
    expect(hudView(scattering, extras).prompt?.key).toBe('beamScatters');
  });

  it('says how many shards the disruptor has', () => {
    expect(messageForEvent({ type: 'DisruptorIncomplete', shards: 2 })).toMatchObject({
      key: 'disruptorIncomplete',
      params: { shards: 2 },
    });
  });
});

describe('T-AUDIO: the Warlord (spec 18.11)', () => {
  const ids = (events: GameEvent[]) => cuesFor(events, fight()).cues.map((cue) => cue.id);

  it('has its cues and its track in the catalogs', () => {
    for (const id of ['warlord_arrival', 'shield_down', 'warlord_destroyed']) {
      expect(CUE_IDS).toContain(id);
    }
    expect(TRACK_IDS).toContain('warlord');
    expect(TRACK_IDS.at(-1)).toBe('warlord');
  });

  it('plays a sound for each of its events', () => {
    expect(ids([{ type: 'BossArrived' }])).toEqual(['warlord_arrival']);
    expect(ids([{ type: 'ShieldDown' }])).toEqual(['shield_down']);
    expect(ids([{ type: 'BossDefeated' }])).toEqual(['warlord_destroyed']);
    expect(ids([{ type: 'BossCharging' }])).toEqual(['alien_charge']);
    expect(ids([{ type: 'BossFired', hit: false, at: [] }])).toEqual(['alien_shot']);
    expect(ids([{ type: 'KeyCollected' }])).toEqual(['relic']);
  });

  it("replaces the level's track with the warlord track when it arrives, and back on a restart", () => {
    const output: MissionAudioOutput = {
      playTrack: vi.fn(),
      playSting: vi.fn(),
      playCue: vi.fn(),
      setLoops: vi.fn(),
      setLowPass: vi.fn(),
      setSuspended: vi.fn(),
    };
    const audio = createMissionAudio(output, 'siege');
    audio.start();
    const state = withState(fight(), { time: 50 });
    audio.update(state, [{ type: 'BossArrived' }]);
    expect(output.playTrack).toHaveBeenLastCalledWith('warlord');
    audio.update(withState(state, { time: 0, warlord: null }), []);
    expect(output.playTrack).toHaveBeenLastCalledWith('siege');
  });
});

describe('T-VM: the briefing of level 24 (spec 18.6)', () => {
  const brief = (relics: string[]) =>
    briefingView(levelById(WARLORD_LEVEL_ID), [], CONSTANTS, relics);

  it('lists the relics owned and those missing', () => {
    expect(brief(ownedRelics({ shards: 2, cells: 1 })).warlord).toEqual({
      canDefeat: false,
      shards: 2,
      lens: false,
      powerCells: 1,
      missingShards: 1,
      missingLens: true,
    });
  });

  it('can defeat the Warlord with all three shards and the lens', () => {
    const view = brief(ownedRelics({ shards: 3, lens: true }));
    expect(view.warlord).toMatchObject({ canDefeat: true, missingShards: 0, missingLens: false });
  });

  it('adds the power cells to the laser it shows', () => {
    const plain = brief([]).laser!;
    expect(brief(ownedRelics({ cells: 3 })).laser).toBe(plain + 3 * COMBAT.POWER_CELL_LASER);
  });

  it('adds the power cells to the laser with a loadout too, as the briefing shows it', () => {
    const level = levelById(WARLORD_LEVEL_ID);
    const plain = resourcesWithLoadout(level, [], [], CONSTANTS).laser!;
    const cells = resourcesWithLoadout(level, [], [], CONSTANTS, ownedRelics({ cells: 1 }));
    expect(cells.laser).toBe(plain + COMBAT.POWER_CELL_LASER);
  });

  it('has no relic section on any other level', () => {
    expect(briefingView(levelById(23), [], CONSTANTS, ownedRelics({ cells: 3 })).warlord).toBe(
      undefined,
    );
  });
});

describe('T-VM: the Warlord marker (spec 18.2)', () => {
  const completedUpTo = (lastId: number): Save => ({
    ...fresh(),
    levels: Object.fromEntries(
      Array.from({ length: lastId }, (_, i) => [
        i + 1,
        { completions: 1, bestScore: 1000, bestTime: 100, stars: 2 },
      ]),
    ),
  });
  const card = (save: Save) => levelCards(save, 2).find((each) => each.levelId === 24)!;

  it("marks level 24's card until the key is in storage", () => {
    expect(card(completedUpTo(24)).warlord).toBe(true);
    expect(card(completedUpTo(12)).warlord).toBe(true);
    const done = completedUpTo(24);
    expect(card({ ...done, frontier: { ...done.frontier, wormholeKey: true } }).warlord).toBe(
      undefined,
    );
  });

  it('marks no other card', () => {
    const others = levelCards(completedUpTo(24), 2).filter((each) => each.levelId !== 24);
    expect(others.every((each) => each.warlord === undefined)).toBe(true);
  });
});

describe('T-VM: the result of level 24 (spec 18.8)', () => {
  const completed = (key: boolean) =>
    withState(fight(), {
      phase: 'COMPLETE',
      wormholeKey: key ? { x: 0, y: 0, z: 0, collected: true } : null,
    });

  it('says that the wormhole is open when the key came home', () => {
    expect(resultView(completed(true))).toMatchObject({ kind: 'complete', wormholeOpen: true });
  });

  it('says nothing of it without the key', () => {
    expect(resultView(completed(false))).not.toHaveProperty('wormholeOpen');
  });
});

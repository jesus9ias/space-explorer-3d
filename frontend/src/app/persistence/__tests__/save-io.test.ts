// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createNewSave } from '../../../meta/save';
import { MIGRATIONS, parseSave, SAVE_KEY, serializeSave } from '../save-io';
import { createSaveStorage, type KeyValueStore } from '../save-storage';

const defaults = () => createNewSave({ language: 'en', theme: 'dark' });

const validSave = () => ({
  ...defaults(),
  introSeen: true,
  tools: ['turbines'],
  levels: { 1: { completions: 3, bestScore: 2450, bestTime: 150.2, stars: 2 } },
  storage: {
    minerals: { verdanite: 6 },
    modules: ['fuel_tank_1'],
    itemsCollected: ['verdania.fuel_tank_1'],
  },
  loadout: ['fuel_tank_1'],
  topRuns: [{ score: 2450, levelId: 1, time: 150.2, date: '2026-11-04', player: 'Explorer' }],
  achievements: { first_steps: '2026-11-04' },
  stats: { explosions: 2 },
});

const parse = (value: unknown) => parseSave(JSON.stringify(value), defaults());

describe('T-SAVE: parse', () => {
  it('uses a new save with no warning when there is nothing saved', () => {
    expect(parseSave(null, defaults())).toEqual({ save: defaults(), warnings: [] });
  });

  it('keeps a valid save as it is', () => {
    const { save, warnings } = parse(validSave());
    expect(warnings).toEqual([]);
    expect(save).toEqual(validSave());
  });

  it('round-trips through serialize', () => {
    const { save } = parseSave(serializeSave(defaults()), defaults());
    expect(save).toEqual(defaults());
  });

  it.each(['not json', '{', 'null', '[]', '42'])('uses a new save for %s, and warns', (text) => {
    const { save, warnings } = parseSave(text, defaults());
    expect(save).toEqual(defaults());
    expect(warnings).toHaveLength(1);
  });
});

describe('T-SAVE: partial recovery', () => {
  it('keeps what is valid and resets the invalid section', () => {
    const { save, warnings } = parse({ ...validSave(), storage: 'broken' });
    expect(save.levels).toEqual(validSave().levels);
    expect(save.storage).toEqual(defaults().storage);
    expect(warnings).toEqual(['storage']);
  });

  it('reports each invalid section', () => {
    const { warnings } = parse({ ...validSave(), tools: 5, stats: null });
    expect(warnings).toEqual(['tools', 'stats']);
  });

  it('fills in a missing section quietly', () => {
    const { topRuns: _topRuns, ...partial } = validSave();
    const { save, warnings } = parse(partial);
    expect(save.topRuns).toEqual([]);
    expect(warnings).toEqual([]);
  });
});

describe('T-SAVE: tampering', () => {
  it('rejects a negative best score', () => {
    const levels = { 1: { completions: 1, bestScore: -5, bestTime: 100, stars: 1 } };
    const { save, warnings } = parse({ ...validSave(), levels });
    expect(save.levels).toEqual({});
    expect(warnings).toEqual(['levels']);
  });

  it('rejects stars out of range', () => {
    const levels = { 1: { completions: 1, bestScore: 5, bestTime: 100, stars: 9 } };
    expect(parse({ ...validSave(), levels }).save.levels).toEqual({});
  });

  it('rejects a level that does not exist', () => {
    const levels = { 99: { completions: 1, bestScore: 5, bestTime: 100, stars: 1 } };
    expect(parse({ ...validSave(), levels }).save.levels).toEqual({});
  });

  it('rejects an unknown language', () => {
    const settings = { ...defaults().settings, language: 'klingon' };
    const { save, warnings } = parse({ ...validSave(), settings });
    expect(save.settings.language).toBe('en');
    expect(warnings).toEqual(['settings']);
  });

  it('rejects a player name that is too long', () => {
    const settings = { ...defaults().settings, playerName: 'x'.repeat(17) };
    expect(parse({ ...validSave(), settings }).warnings).toEqual(['settings']);
  });

  it('rejects volumes out of range', () => {
    const settings = { ...defaults().settings, musicVolume: 3 };
    expect(parse({ ...validSave(), settings }).warnings).toEqual(['settings']);
  });
});

describe('T-SAVE: migrations', () => {
  it('has one for each previous version', () => {
    expect(Object.keys(MIGRATIONS)).toEqual(['0']);
  });

  it('migrates a save with no version, keeping its progress', () => {
    const { version: _version, ...old } = validSave();
    const { save, warnings } = parse(old);
    expect(save.version).toBe(1);
    expect(save.levels).toEqual(validSave().levels);
    expect(warnings).toEqual([]);
  });

  it('uses a new save for a version newer than the game, and warns', () => {
    const { save, warnings } = parse({ ...validSave(), version: 99 });
    expect(save).toEqual(defaults());
    expect(warnings).toHaveLength(1);
  });
});

function memoryStore(initial: string | null = null): KeyValueStore & { value: string | null } {
  return {
    value: initial,
    getItem() {
      return this.value;
    },
    setItem(_key, value) {
      this.value = value;
    },
  };
}

describe('T-SAVE: storage', () => {
  it('loads and saves under the save key', () => {
    const store = memoryStore();
    const storage = createSaveStorage(store, defaults());
    expect(storage.available).toBe(true);
    storage.write({ ...defaults(), introSeen: true });
    expect(JSON.parse(store.value!).introSeen).toBe(true);
    expect(SAVE_KEY).toBe('se3d_save');
  });

  it('reads what is stored', () => {
    const store = memoryStore(serializeSave({ ...defaults(), introSeen: true }));
    expect(createSaveStorage(store, defaults()).initial.save.introSeen).toBe(true);
  });

  it('works in memory when storage throws on read', () => {
    const store: KeyValueStore = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    };
    const storage = createSaveStorage(store, defaults());
    expect(storage.available).toBe(false);
    expect(storage.initial.save).toEqual(defaults());
    expect(() => storage.write(defaults())).not.toThrow();
  });

  it('works in memory when there is no storage at all', () => {
    expect(createSaveStorage(null, defaults()).available).toBe(false);
  });

  it('reports storage as unavailable once a write fails', () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem() {
        throw new Error('full');
      },
    };
    const storage = createSaveStorage(store, defaults());
    storage.write(defaults());
    expect(storage.available).toBe(false);
  });
});

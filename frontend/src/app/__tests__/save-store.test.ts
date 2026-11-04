// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createNewSave } from '../../meta/save';
import { createSaveStorage, type KeyValueStore } from '../persistence/save-storage';
import { createSaveStore } from '../save-store';

const defaults = () => createNewSave({ language: 'en', theme: 'dark' });

function setup() {
  const setItem = vi.fn();
  const store: KeyValueStore = { getItem: () => null, setItem };
  return { setItem, saveStore: createSaveStore(createSaveStorage(store, defaults())) };
}

describe('save store', () => {
  it('starts with what storage holds', () => {
    expect(setup().saveStore.getSnapshot()).toEqual(defaults());
  });

  it('applies a change, and writes it in one save', () => {
    const { saveStore, setItem } = setup();
    saveStore.update((save) => ({ ...save, introSeen: true }));
    expect(saveStore.getSnapshot().introSeen).toBe(true);
    expect(setItem).toHaveBeenCalledOnce();
  });

  it('notifies subscribers', () => {
    const { saveStore } = setup();
    const listener = vi.fn();
    const unsubscribe = saveStore.subscribe(listener);
    saveStore.update((save) => ({ ...save, introSeen: true }));
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    saveStore.update((save) => ({ ...save, introSeen: false }));
    expect(listener).toHaveBeenCalledOnce();
  });

  it('writes nothing when a change changes nothing', () => {
    const { saveStore, setItem } = setup();
    saveStore.update((save) => save);
    expect(setItem).not.toHaveBeenCalled();
  });

  it('reports the warnings of the load, and whether storage works', () => {
    const { saveStore } = setup();
    expect(saveStore.warnings).toEqual([]);
    expect(saveStore.storageAvailable()).toBe(true);
  });
});

import type { Save } from '../../meta/save';
import { parseSave, SAVE_KEY, serializeSave, type ParsedSave } from './save-io';

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export interface SaveStorage {
  /** False when progress cannot be kept, as in a private window. */
  readonly available: boolean;
  readonly initial: ParsedSave;
  write(save: Save): void;
}

/** Reads and writes the save. With no storage, the game still plays, in memory (spec 10.2). */
export function createSaveStorage(store: KeyValueStore | null, defaults: Save): SaveStorage {
  let available = store !== null;
  let initial: ParsedSave = { save: defaults, warnings: [] };

  if (store) {
    try {
      initial = parseSave(store.getItem(SAVE_KEY), defaults);
    } catch {
      available = false;
    }
  }

  return {
    get available() {
      return available;
    },
    initial,
    write(save) {
      if (!store || !available) return;
      try {
        store.setItem(SAVE_KEY, serializeSave(save));
      } catch {
        available = false;
      }
    },
  };
}

/** True when this browser has never saved the game. Unavailable storage says nothing, so false. */
export function readsNoSave(store: KeyValueStore | null): boolean {
  try {
    return store !== null && store.getItem(SAVE_KEY) === null;
  } catch {
    return false;
  }
}

/** Even reading window.localStorage can throw when the browser blocks it. */
export function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

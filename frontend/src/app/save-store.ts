import type { Save } from '../meta/save';
import type { SaveStorage } from './persistence/save-storage';

export interface SaveStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Save;
  /** Applies one change and writes it in one save, so that a save is never half-applied. */
  update(change: (save: Save) => Save): void;
  readonly warnings: readonly string[];
  storageAvailable(): boolean;
}

export function createSaveStore(storage: SaveStorage): SaveStore {
  let save = storage.initial.save;
  const listeners = new Set<() => void>();

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => save,
    update(change) {
      const next = change(save);
      if (next === save) return;
      save = next;
      storage.write(save);
      listeners.forEach((listener) => listener());
    },
    warnings: storage.initial.warnings,
    storageAvailable: () => storage.available,
  };
}

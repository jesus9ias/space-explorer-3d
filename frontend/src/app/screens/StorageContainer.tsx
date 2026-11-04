import { useEffect, useState } from 'react';
import type { Save } from '../../meta/save';
import { StorageScreen } from '../../ui/StorageScreen';
import { storageView } from '../viewmodels/storage';

/** Loads three.js only when Storage opens, and keeps the pictures out of ui (spec 3.3). */
export function StorageContainer({ save, onClose }: { save: Save; onClose(): void }) {
  const [previews, setPreviews] = useState<Partial<Record<string, string>>>({});

  useEffect(() => {
    let active = true;
    import('../../render/mineral-previews')
      .then(({ renderMineralPreviews }) => {
        if (active) setPreviews(renderMineralPreviews());
      })
      .catch(() => {
        // The screen works without pictures.
      });
    return () => {
      active = false;
    };
  }, []);

  return <StorageScreen view={storageView(save)} previews={previews} onClose={onClose} />;
}

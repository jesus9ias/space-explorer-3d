import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { levelById, levelsOfRegion } from '../../../src/content/levels';
import type { RelicId } from '../../../src/content/types';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';
const WARLORD_LEVEL_ID = 24;

const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

function completedUpTo(lastId: number, save: Save): Save {
  return {
    ...save,
    levels: Object.fromEntries(
      Array.from({ length: lastId }, (_, i) => [
        i + 1,
        { completions: 1, bestScore: 1000, bestTime: 100, stars: 2 },
      ]),
    ),
  };
}

const drops = (relic: RelicId) =>
  levelsOfRegion(2).flatMap((level) =>
    (level.aliens ?? []).flatMap((alien) =>
      alien.drop && 'relic' in alien.drop && alien.drop.relic === relic
        ? [`${level.slug}.${relic}`]
        : [],
    ),
  );

async function seed(page: Page, save: Save): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key!, value!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
}

// REG-08

Given('a save where level 24 is completed and the key is not in storage', async ({ page }) => {
  await seed(page, completedUpTo(WARLORD_LEVEL_ID, newSave()));
});

When('the Region II tab shows', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('tab', { name: /Region II/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

Then('the summary says that the Warlord still stands', async ({ page }) => {
  await expect(page.getByText('The Warlord still stands')).toBeVisible();
});

Then('the level 24 card shows the Warlord marker', async ({ page }) => {
  const card = page.getByRole('article', { name: levelById(WARLORD_LEVEL_ID).name });
  await expect(card).toHaveAttribute('data-warlord', 'true');
  await expect(card.getByText('The Warlord waits here')).toBeVisible();
});

// REL-05

Given('storage holds 2 shards and no lens', async ({ page }) => {
  const save = completedUpTo(WARLORD_LEVEL_ID - 1, newSave());
  await seed(page, {
    ...save,
    frontier: { ...save.frontier, relics: drops('disruptor_shard').slice(0, 2) },
  });
});

Then('it says that the Warlord cannot be defeated', async ({ page }) => {
  await expect(page.getByText(/The Warlord cannot be defeated/)).toBeVisible();
});

Then('it lists 1 missing shard and the missing lens', async ({ page }) => {
  await expect(page.getByText('Missing: 1 Disruptor Shard')).toBeVisible();
  await expect(page.getByText('Missing: Prism Lens')).toBeVisible();
});

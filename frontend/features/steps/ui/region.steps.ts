import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { levelById } from '../../../src/content/levels';
import type { ModuleId } from '../../../src/content/types';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

const SIX_MODULES: ModuleId[] = [
  'fuel_tank_1',
  'hull_plating',
  'gyro',
  'shocks',
  'shield_1',
  'fuel_tank_2',
];
const SIX_NAMES = [
  /Aux Fuel Tank Mk I\b/,
  /Hull Plating/,
  /Gyro Stabilizer/,
  /Shock Absorbers/,
  /Asteroid Shield\b/,
  /Aux Fuel Tank Mk II\b/,
];

function completedUpTo(lastId: number, save: Save): Save {
  return {
    ...save,
    levels: Object.fromEntries(
      Array.from({ length: lastId }, (_, i) => [
        i + 1,
        { completions: 1, bestScore: 0, bestTime: 0, stars: 0 },
      ]),
    ),
  };
}

const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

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

async function openSelector(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('article').first()).toBeVisible();
}

const regionTab = (page: Page, name: RegExp) => page.getByRole('tab', { name });

// REG-02

Given('a save where level 12 has never been completed', async ({ page }) => {
  await seed(page, completedUpTo(11, newSave()));
});

Then('there are no region tabs', async ({ page }) => {
  await expect(page.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('tablist')).toHaveCount(0);
});

Then('there are {int} level cards', async ({ page }, count: number) => {
  await expect(page.getByRole('article')).toHaveCount(count);
});

// REG-03 and REG-04

Given(
  'a save where levels {int} to {int} are completed',
  async ({ page }, first: number, last: number) => {
    expect(first).toBe(1);
    await seed(page, completedUpTo(last, newSave()));
  },
);

Then('the Region II tab is selected', async ({ page }) => {
  await expect(regionTab(page, /Region II/)).toHaveAttribute('aria-selected', 'true');
});

Then('the level {int} card is current', async ({ page }, levelId: number) => {
  await expect(page.getByRole('article', { name: levelById(levelId).name })).toHaveAttribute(
    'data-current',
    'true',
  );
});

When('the player selects the Region I tab', async ({ page }) => {
  await openSelector(page);
  await regionTab(page, /Region I\b/).click();
});

Then('the summary reads {int} of {int} planets completed', async ({ page }, done, total) => {
  await expect(page.getByText(`${done} of ${total} planets completed`)).toBeVisible();
});

// REG-06

Given('Region II is open and storage holds 6 modules', async ({ page }) => {
  const save = completedUpTo(12, newSave());
  await seed(page, { ...save, storage: { ...save.storage, modules: SIX_MODULES } });
});

When('the player opens the briefing of level {int}', async ({ page }, levelId: number) => {
  await openSelector(page);
  await page
    .getByRole('article', { name: levelById(levelId).name })
    .getByRole('button', { name: 'Play' })
    .click();
});

Then('those modules can be equipped in 5 slots', async ({ page }) => {
  await expect(page.getByText('Slots: 0 / 5')).toBeVisible();
  for (const name of SIX_NAMES.slice(0, 5)) await page.getByRole('button', { name }).click();
  await expect(page.getByText('Slots: 5 / 5')).toBeVisible();
});

Then('a sixth cannot be added', async ({ page }) => {
  await expect(page.getByRole('button', { name: SIX_NAMES[5] })).toBeDisabled();
});

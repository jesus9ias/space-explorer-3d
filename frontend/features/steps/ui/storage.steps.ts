import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { levelById } from '../../../src/content/levels';
import { MINERALS } from '../../../src/content/minerals';
import { MODULES } from '../../../src/content/modules';
import type { ModuleId } from '../../../src/content/types';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

function owning(modules: ModuleId[], change: (save: Save) => Save = (save) => save): Save {
  const save = createNewSave({ language: 'en', theme: 'dark' });
  return change({ ...save, storage: { ...save.storage, modules } });
}

const completedUpTo = (lastId: number) => (save: Save) => ({
  ...save,
  levels: Object.fromEntries(
    Array.from({ length: lastId }, (_, i) => [
      i + 1,
      { completions: 1, bestScore: 0, bestTime: 0, stars: 0 },
    ]),
  ),
});

async function seed(page: Page, save: Save): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      // Only the first load is seeded, so that a reload reads what the game saved.
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key!, value!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
}

const readSave = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), SAVE_KEY);

// ?render=off keeps these from depending on a graphics card.
const openSelector = (page: Page) => page.goto('/?render=off');

async function openBriefing(page: Page, levelId: number): Promise<void> {
  await openSelector(page);
  await page
    .getByRole('article', { name: levelById(levelId).name })
    .getByRole('button', { name: 'Play' })
    .click();
}

async function collectItem(page: Page): Promise<void> {
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      items: state.items.map((item, i) => ({ ...item, collected: i === 0 })),
    })),
  );
}

// Reloading

Given('a mission with an optional item in cargo', async ({ page }) => {
  await page.goto('/?level=1&phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
  await collectItem(page);
});

When('the page is reloaded', async ({ page }) => {
  await page.reload();
  await page.waitForFunction(() => window.dbg !== undefined);
});

Then('storage does not contain the module', async ({ page }) => {
  const save = await readSave(page);
  expect(save?.storage?.modules ?? []).toEqual([]);
});

// The HUD

When('the lander collects an optional item', async ({ page }) => {
  await collectItem(page);
});

Then('the HUD shows the item in cargo as unconfirmed', async ({ page }) => {
  await expect(page.getByText('Cargo: 1 item (unconfirmed)')).toBeVisible();
});

// The Storage screen

Given('storage holds verdanite and the module fuel_tank_1', async ({ page }) => {
  await seed(
    page,
    owning(['fuel_tank_1'], (save) => ({
      ...save,
      storage: { ...save.storage, minerals: { verdanite: 6 } },
    })),
  );
});

When('the player opens Storage', async ({ page }) => {
  await openSelector(page);
  await page.getByRole('button', { name: 'Storage' }).click();
});

Then('verdanite shows with its count', async ({ page }) => {
  await expect(page.getByRole('listitem', { name: 'Verdanite' })).toContainText('Recovered: 6');
});

Then('fuel_tank_1 shows with its effect and origin planet', async ({ page }) => {
  await page.getByRole('tab', { name: 'Modules' }).click();
  const module = page.getByRole('listitem', { name: 'Aux Fuel Tank Mk I' });
  await expect(module).toContainText('+15 fuel');
  await expect(module).toContainText('Found on Verdania');
});

Then('things not found show as silhouettes', async ({ page }) => {
  // Every module but the one owned, Region II's included (spec 18.7).
  await expect(page.getByRole('listitem', { name: 'Unknown' })).toHaveCount(MODULES.length - 1);
  await page.getByRole('tab', { name: 'Minerals' }).click();
  // Every kind but verdanite, Region II's included (spec 18.9).
  await expect(page.getByRole('listitem', { name: 'Unknown' })).toHaveCount(MINERALS.length - 1);
});

// The loadout

Given('storage holds {int} modules', async ({ page }, count: number) => {
  const modules: ModuleId[] = ['fuel_tank_1', 'hull_plating', 'gyro', 'shocks'];
  await seed(page, owning(modules.slice(0, count)));
});

When('the player opens a briefing', async ({ page }) => {
  await openBriefing(page, 1);
});

Then('those modules can be equipped in 3 slots', async ({ page }) => {
  await expect(page.getByText('Slots: 0 / 3')).toBeVisible();
  for (const name of [/Aux Fuel Tank Mk I/, /Hull Plating/, /Gyro Stabilizer/]) {
    await page.getByRole('button', { name }).click();
  }
  await expect(page.getByText('Slots: 3 / 3')).toBeVisible();
});

Then('a fourth cannot be added', async ({ page }) => {
  await expect(page.getByRole('button', { name: /Shock Absorbers/ })).toBeDisabled();
});

Given('a briefing for a level with {int} fuel', async ({ page }, fuel: number) => {
  expect(levelById(1).fuel).toBe(fuel);
  await seed(page, owning(['fuel_tank_1']));
  await openBriefing(page, 1);
  await expect(page.getByText(`Fuel: ${fuel}`)).toBeVisible();
});

When('the player equips fuel_tank_1', async ({ page }) => {
  await page.getByRole('button', { name: /Aux Fuel Tank Mk I/ }).click();
});

Then('the briefing shows {int} fuel', async ({ page }, fuel: number) => {
  await expect(page.getByText(`Fuel: ${fuel}`)).toBeVisible();
});

Given('a level that recommends gyro, and a player who owns it', async ({ page }) => {
  expect(levelById(4).recommended).toContain('gyro');
  await seed(page, owning(['gyro'], completedUpTo(3)));
});

When('the briefing opens', async ({ page }) => {
  await openBriefing(page, 4);
});

Then('gyro is marked as recommended', async ({ page }) => {
  await expect(page.getByRole('button', { name: /Gyro Stabilizer/ })).toContainText('Recommended');
});

Given('a player with an empty loadout', async ({ page }) => {
  await seed(page, owning([]));
  await openBriefing(page, 1);
});

When('the player chooses Launch', async ({ page }) => {
  await page.getByRole('button', { name: 'Launch' }).click();
});

Then('the mission starts', async ({ page }) => {
  await page.waitForFunction(() => window.dbg !== undefined);
  expect(await page.evaluate(() => window.dbg!.state().phase)).toBe('DEPARTURE');
});

Given('a player who launched with gyro equipped', async ({ page }) => {
  await seed(page, owning(['gyro'], completedUpTo(1)));
  await openBriefing(page, 1);
  await page.getByRole('button', { name: /Gyro Stabilizer/ }).click();
  await page.getByRole('button', { name: 'Launch' }).click();
  await page.waitForFunction(() => window.dbg !== undefined);
  expect((await readSave(page)).loadout).toEqual(['gyro']);
});

When('the player opens another briefing', async ({ page }) => {
  await openBriefing(page, 2);
});

Then('gyro is still equipped', async ({ page }) => {
  await expect(page.getByRole('button', { name: /Gyro Stabilizer/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

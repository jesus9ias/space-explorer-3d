import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { REGION_SIZE } from '../../../src/content/levels';
import { createNewSave } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

/** The build that `npm run test:ui` has just made, served as it would be in production. */
export const PRODUCTION_URL = 'http://localhost:4174';

const openedUrls = new WeakMap<Page, string[]>();

Given('a production build', async ({ page }) => {
  const save = { ...createNewSave({ language: 'en', theme: 'dark' }), introSeen: true };
  await page.addInitScript(
    (value) => localStorage.setItem('se3d_save', value),
    JSON.stringify(save),
  );
});

When('the page opens with ?god or ?phase=surface', async ({ page }) => {
  openedUrls.set(page, ['/?god', '/?phase=surface', '/?level=3&render=off', '/?mission']);
});

Then('the game behaves normally', async ({ page }) => {
  for (const path of openedUrls.get(page)!) {
    await page.goto(PRODUCTION_URL + path);
    // The level selector, and not a mission that the address asked for.
    await expect(page.getByRole('article')).toHaveCount(REGION_SIZE);
    await expect(page.locator('canvas')).toHaveCount(0);
  }
});

Then('window.dbg is not defined', async ({ page }) => {
  const debug = await page.evaluate(() => ({
    dbg: typeof window.dbg,
    audio: typeof window.dbgAudio,
  }));
  expect(debug).toEqual({ dbg: 'undefined', audio: 'undefined' });
});

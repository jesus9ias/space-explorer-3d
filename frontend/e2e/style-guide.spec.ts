import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { REGION_SIZE } from '../src/content/levels';

// The build that `npm run test:ui` has just made, served as it would be in production.
const PRODUCTION_URL = 'http://localhost:4174';
const ASSETS = resolve(import.meta.dirname, '../dist/assets');

test('the development build shows the style guide, with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?styleguide');
  await expect(page.getByRole('heading', { name: 'Style guide' })).toBeVisible();
  await expect(page.locator('[data-orbs] svg')).toHaveCount(10);
  // Starts at the top, whatever its dialogs asked to focus, and the page can scroll.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.mouse.wheel(0, 800);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('production ignores the address and opens the game', async ({ page }) => {
  await page.goto(`${PRODUCTION_URL}/?styleguide`);
  await expect(page.locator('.style-guide')).toHaveCount(0);
  await page
    .getByRole('button', { name: /Skip|Saltar/ })
    .click({ timeout: 30000 })
    .catch(() => undefined);
  // One region's cards show at a time (spec 18.2).
  await expect(page.getByRole('article')).toHaveCount(REGION_SIZE);
});

test('no part of the guide reaches the production build', () => {
  const files = readdirSync(ASSETS);
  expect(files.filter((file) => /style-?guide/i.test(file))).toEqual([]);
  for (const file of files.filter((name) => /\.(js|css)$/.test(name))) {
    expect(readFileSync(resolve(ASSETS, file), 'utf8'), file).not.toContain('style-guide');
  }
});

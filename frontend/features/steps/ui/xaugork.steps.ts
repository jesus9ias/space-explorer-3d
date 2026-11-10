import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { levelById } from '../../../src/content/levels';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';
const LEVEL = 13;
/** The full launch is 7 s, and the page needs time to load the mission first. */
const LAUNCH_TIMEOUT = 20_000;

function regionOpen(transmissionsSeen: number[]): Save {
  const save = createNewSave({ language: 'en', theme: 'dark' });
  return {
    ...save,
    levels: Object.fromEntries(
      Array.from({ length: LEVEL - 1 }, (_, i) => [
        i + 1,
        { completions: 1, bestScore: 0, bestTime: 0, stars: 0 },
      ]),
    ),
    frontier: { ...save.frontier, transmissionsSeen },
  };
}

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

const readSave = async (page: Page): Promise<Save> =>
  JSON.parse((await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)) ?? '{}') as Save;

const missionTime = (page: Page) => page.evaluate(() => window.dbg!.state().time);
const missionPhase = (page: Page) => page.evaluate(() => window.dbg!.state().phase);

const hostile = (page: Page) => page.getByRole('dialog', { name: 'Transmission · Xaugork Empire' });
const command = (page: Page) =>
  page.getByRole('dialog', { name: 'Transmission · Central Command' });
const anyTransmission = (page: Page) => page.getByRole('dialog', { name: /^Transmission · / });

async function launchLevel(page: Page): Promise<void> {
  await page.goto('/?render=off');
  await page
    .getByRole('article', { name: levelById(LEVEL).name })
    .getByRole('button', { name: 'Play' })
    .click();
  await page.getByRole('button', { name: 'Launch' }).click();
  await page.waitForFunction(() => window.dbg !== undefined);
}

async function orbitRunning(page: Page): Promise<void> {
  await expect.poll(() => missionPhase(page), { timeout: LAUNCH_TIMEOUT }).toBe('ORBIT');
  await expect.poll(() => missionTime(page)).toBeGreaterThan(0);
}

// XAU-05

Given('level 13 has never been launched', async ({ page }) => {
  await seed(page, regionOpen([]));
});

When('the player launches level 13 and the launch ends', async ({ page }) => {
  await launchLevel(page);
  await expect(anyTransmission(page)).toBeVisible({ timeout: LAUNCH_TIMEOUT });
});

Then('the transmission of the Xaugork Empire shows with no Skip', async ({ page }) => {
  await expect(hostile(page)).toBeVisible();
  await expect(hostile(page)).toContainText('This region belongs to the Xaugork Empire');
  await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
});

Then('then the transmission of Central Command', async ({ page }) => {
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(command(page)).toBeVisible();
  await expect(command(page)).toContainText('this is Central Command');
  await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
});

Then('the mission clock does not run until it ends', async ({ page }) => {
  expect(await missionPhase(page)).toBe('ORBIT');
  expect(await missionTime(page)).toBe(0);
  await page.waitForTimeout(500);
  expect(await missionTime(page)).toBe(0);
  expect((await readSave(page)).frontier.transmissionsSeen).toEqual([]);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(anyTransmission(page)).toHaveCount(0);
  await orbitRunning(page);
  await expect.poll(async () => (await readSave(page)).frontier.transmissionsSeen).toEqual([LEVEL]);
});

// XAU-06

Given('the transmission of level 13 has been seen', async ({ page }) => {
  await seed(page, regionOpen([LEVEL]));
});

Then('the transmission shows with Skip', async ({ page }) => {
  await expect(hostile(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
  expect(await missionTime(page)).toBe(0);
});

Then('Esc ends it and orbit starts', async ({ page }) => {
  await page.keyboard.press('Escape');
  await expect(anyTransmission(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
  await orbitRunning(page);
  expect(await page.evaluate(() => window.dbg!.paused())).toBe(false);
});

// XAU-07

Given('a mission on level 13 after its transmission', async ({ page }) => {
  await seed(page, regionOpen([LEVEL]));
  await launchLevel(page);
  await expect(anyTransmission(page)).toBeVisible({ timeout: LAUNCH_TIMEOUT });
  await page.getByRole('button', { name: 'Skip' }).click();
  await orbitRunning(page);
});

When('the player restarts from pause', async ({ page }) => {
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect.poll(() => missionPhase(page)).toBe('DEPARTURE');
});

Then('orbit starts with no transmission', async ({ page }) => {
  await orbitRunning(page);
  await expect(anyTransmission(page)).toHaveCount(0);
});

import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import type { AudioSnapshot } from '../../../src/app/audio/audio-director';
import '../../../src/app/debug';
import { LEVELS, levelById } from '../../../src/content/levels';
import type { TrackId } from '../../../src/content/types';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

const completedUpTo = (lastId: number): Save => ({
  ...createNewSave({ language: 'en', theme: 'dark' }),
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

const audio = (page: Page): Promise<AudioSnapshot> =>
  page.evaluate(() => window.dbgAudio!.snapshot());

async function openBriefing(page: Page, levelId: number): Promise<void> {
  await page.goto('/?render=off');
  await page
    .getByRole('article', { name: levelById(levelId).name })
    .getByRole('button', { name: 'Play' })
    .click();
}

async function launch(page: Page, levelId: number): Promise<void> {
  await openBriefing(page, levelId);
  await page.getByRole('button', { name: 'Launch' }).click();
  await page.waitForFunction(() => window.dbg !== undefined);
}

const expectTrack = (page: Page, track: TrackId) =>
  expect.poll(async () => (await audio(page)).track).toBe(track);

/** A level with wind, high in its descent, so that a loop runs with no key held. */
async function missionWithALoop(page: Page): Promise<void> {
  const windy = LEVELS.find((level) => level.wind > 0)!;
  await seed(page, completedUpTo(windy.id - 1));
  await page.goto(`/?level=${windy.id}&phase=descent&render=off`);
  await page.waitForFunction(() => window.dbg !== undefined);
  await page.mouse.click(5, 5);
  await expect.poll(async () => (await audio(page)).loops).toContain('wind');
}

Given('a level with the track {string}', async ({ page }, track: TrackId) => {
  const level = LEVELS.find((candidate) => candidate.music === track)!;
  await seed(page, completedUpTo(level.id - 1));
  await openBriefing(page, level.id);
});

Then('the track {string} plays', async ({ page }, track: TrackId) => {
  await expectTrack(page, track);
  // Not only asked for: sound really leaves the graph.
  await expect.poll(async () => (await audio(page)).level, { timeout: 15000 }).toBeGreaterThan(0);
});

Given('level 1 and level 2 have different tracks', async ({ page }) => {
  expect(levelById(1).music).not.toBe(levelById(2).music);
  await seed(page, completedUpTo(1));
});

When('the player plays one and then the other', async ({ page }) => {
  await launch(page, 1);
  await expectTrack(page, levelById(1).music);
  await launch(page, 2);
});

Then('the music changes', async ({ page }) => {
  await expectTrack(page, levelById(2).music);
});

Given('a mission with music and loops playing', async ({ page }) => {
  await missionWithALoop(page);
  expect((await audio(page)).suspended).toBe(false);
});

When('the player pauses', async ({ page }) => {
  await page.keyboard.press('Escape');
});

Then('all audio is suspended', async ({ page }) => {
  await expect.poll(async () => (await audio(page)).suspended).toBe(true);
  await expect.poll(async () => (await audio(page)).engine).toBe('suspended');
});

When('the player continues', async ({ page }) => {
  await page.getByRole('button', { name: 'Continue' }).click();
});

Then('the music and the loops of the current state resume', async ({ page }) => {
  await expect.poll(async () => (await audio(page)).suspended).toBe(false);
  await expect.poll(async () => (await audio(page)).engine).toBe('running');
  const now = await audio(page);
  expect(now.track).not.toBeNull();
  expect(now.loops).toContain('wind');
});

When('the player sets music to 0 and keeps effects on', async ({ page }) => {
  await page.goto('/?render=off');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('slider', { name: 'Music' }).fill('0');
});

Then('music is silent and effects still play', async ({ page }) => {
  const before = await audio(page);
  expect(before.musicVolume).toBe(0);
  expect(before.sfxVolume).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect.poll(async () => (await audio(page)).cuesPlayed).toBeGreaterThan(before.cuesPlayed);
});

Then('the settings are the same after a reload', async ({ page }) => {
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('slider', { name: 'Music' })).toHaveValue('0');
  expect((await audio(page)).musicVolume).toBe(0);
});

Given('the audio files cannot be loaded', async ({ page }) => {
  // Only the files: in a development build, the audio code also has audio in its path.
  await page.route(/\/audio\/(music|sfx)\//, (route) => route.abort());
});

const pageErrors = new WeakMap<Page, Error[]>();

When('a mission is played', async ({ page }) => {
  const errors: Error[] = [];
  pageErrors.set(page, errors);
  page.on('pageerror', (error) => errors.push(error));
  await page.goto('/?phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
  await page.keyboard.down('Space');
  await expect.poll(() => page.evaluate(() => window.dbg!.counts.LiftedOff)).toBeGreaterThan(0);
  await page.keyboard.up('Space');
});

Then('it works normally with no visible error', async ({ page }) => {
  const before = await page.evaluate(() => window.dbg!.state().time);
  await expect.poll(() => page.evaluate(() => window.dbg!.state().time)).toBeGreaterThan(before);
  expect(pageErrors.get(page)).toEqual([]);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

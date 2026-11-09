import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import {
  OUTRO_CREDITS_MS,
  OUTRO_ENTRY_MS,
  OUTRO_EXIT_DURATION_MS,
  OUTRO_LINES,
  OUTRO_MONTAGE,
  OUTRO_PAUSE_MS,
} from '../../../src/content/cinematics';
import en from '../../../src/i18n/en.json' with { type: 'json' };
import es from '../../../src/i18n/es.json' with { type: 'json' };
import type { Language } from '../../../src/content/language';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

const finished = (language: Language = 'en'): Save => {
  const save = createNewSave({ language, theme: 'dark' });
  return {
    ...save,
    introSeen: true,
    settings: { ...save.settings, language },
    levels: { 12: { completions: 1, bestScore: 0, bestTime: 0, stars: 0 } },
  };
};

async function seed(page: Page, save: Save, extra: { cinematics?: boolean } = {}): Promise<void> {
  await page.addInitScript(
    ([key, value, cinematics]) => {
      if (cinematics) {
        window.__e2eCinematics = true;
        window.__e2eAutoIntro = true;
      }
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key as string, value as string);
    },
    [SAVE_KEY, JSON.stringify(save), extra.cinematics === true] as const,
  );
}

async function replayEnding(page: Page, language: Language = 'en'): Promise<void> {
  const catalog = language === 'es' ? es : en;
  await page.clock.install();
  await seed(page, finished(language));
  await page.goto('/');
  await page.getByRole('button', { name: catalog.select.replayEnding }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

const line = (page: Page) => page.getByTestId('outro-line');
const lineText = (catalog: typeof en, number: number) =>
  catalog.outro[`line${number}` as keyof typeof catalog.outro];

// The intro in 3D

Given('a new save and the cinematics on', async ({ page }) => {
  await seed(page, createNewSave({ language: 'en', theme: 'dark' }), { cinematics: true });
  await page.goto('/');
});

Then('the 3D shot {string} is drawn behind the story', async ({ page }, shot: string) => {
  const cinematic = page.getByTestId('cinematic');
  await expect(cinematic).toHaveAttribute('data-shot', shot, { timeout: 30000 });
  await expect(cinematic.locator('canvas')).toBeVisible();
});

Then('no 3D shot is drawn', async ({ page }) => {
  await expect(page.getByTestId('intro-paragraph')).toBeVisible();
  await expect(page.getByTestId('cinematic')).toHaveCount(0);
});

// The ending

When('the player presses Back to missions', async ({ page }) => {
  await page.getByRole('button', { name: 'Back to missions' }).click();
});

Then('the transmission line {int} shows', async ({ page }, number: number) => {
  await expect(line(page)).toHaveText(lineText(en, number));
});

Given('the ending is replayed', async ({ page }) => {
  await replayEnding(page);
});

Given('the language is Spanish and the ending is replayed', async ({ page }) => {
  await replayEnding(page, 'es');
});

// Each step of the ending sets its own timer once the last one has fired.
async function passFalseEnding(page: Page): Promise<void> {
  for (const { durationMs } of OUTRO_MONTAGE) await page.clock.runFor(durationMs);
}

async function passCredits(page: Page): Promise<void> {
  await page.clock.runFor(OUTRO_CREDITS_MS);
  await page.clock.runFor(OUTRO_PAUSE_MS);
}

When('the false ending passes', async ({ page }) => {
  await passFalseEnding(page);
});

When('the credits pass', async ({ page }) => {
  await passCredits(page);
});

When('the false ending and the credits pass', async ({ page }) => {
  await passFalseEnding(page);
  await passCredits(page);
});

When('the first line of the transmission passes', async ({ page }) => {
  await page.clock.runFor(OUTRO_LINES[0]!.durationMs);
});

Then('the credits roll', async ({ page }) => {
  await expect(page.getByTestId('credits')).toBeVisible();
  await expect(page.getByTestId('credits')).toContainText(en.credits.thanks);
});

Then('the ending cannot be skipped yet', async ({ page }) => {
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: en.intro.skip })).toHaveCount(0);
});

Then('no line of the transmission shows', async ({ page }) => {
  await expect(line(page)).toHaveCount(0);
});

Then('each line of the transmission shows in order', async ({ page }) => {
  for (const [index, { durationMs }] of OUTRO_LINES.entries()) {
    await expect(line(page)).toHaveText(lineText(en, index + 1));
    await page.clock.runFor(durationMs);
  }
  await expect(line(page)).toHaveCount(0);
});

Then('the overlay dissolves after the last shot', async ({ page }) => {
  await page.clock.runFor(OUTRO_ENTRY_MS);
  await expect(page.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
  await page.clock.runFor(OUTRO_EXIT_DURATION_MS);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

Then('the music track is {string}', async ({ page }, track: string) => {
  await expect.poll(() => page.evaluate(() => window.dbgAudio!.snapshot().track)).toBe(track);
});

Given('a save where level 12 was completed', async ({ page }) => {
  await seed(page, finished());
  await page.goto('/');
});

Given('a save where level 12 was not completed', async ({ page }) => {
  await seed(page, { ...finished(), levels: {} });
  await page.goto('/');
});

Then('the Replay ending control is shown', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Replay ending' })).toBeVisible();
});

Then('the Replay ending control is not shown', async ({ page }) => {
  await expect(page.getByRole('article')).toHaveCount(12);
  await expect(page.getByRole('button', { name: 'Replay ending' })).toHaveCount(0);
});

Then('the transmission line {int} is in Spanish', async ({ page }, number: number) => {
  await expect(line(page)).toHaveText(lineText(es, number));
});

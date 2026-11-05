import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import {
  INTRO_AUDIO_VOLUME,
  INTRO_EXIT_DURATION_MS,
  INTRO_PARAGRAPH_COUNT,
  INTRO_PARAGRAPH_DURATION_MS,
} from '../../../src/content/intro';
import en from '../../../src/i18n/en.json' with { type: 'json' };
import es from '../../../src/i18n/es.json' with { type: 'json' };
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

declare global {
  interface Window {
    __playedAudio?: HTMLMediaElement[];
  }
}

const newSave = (change: Partial<Save> = {}): Save => ({
  ...createNewSave({ language: 'en', theme: 'dark' }),
  ...change,
});

/** Asks for the intro on every load (D-27), and seeds the save on the first one only. */
async function seed(page: Page, save: Save): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      window.__e2eAutoIntro = true;
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key!, value!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
}

/** Records what plays, without needing a sound device or a decoded file. */
async function spyOnAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__playedAudio = [];
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      window.__playedAudio!.push(this);
      return Promise.resolve();
    };
  });
}

const dialog = (page: Page) => page.getByRole('dialog');
const paragraphText = (page: Page) => page.getByTestId('intro-paragraph');
const expectParagraph = (page: Page, catalog: typeof en, number: number) =>
  expect(paragraphText(page)).toHaveText(catalog.intro[`p${number}` as keyof typeof catalog.intro]);

async function openStartScreen(page: Page, save: Save = newSave()): Promise<void> {
  await seed(page, save);
  await spyOnAudio(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
}

/** With a controlled clock, so that a scenario does not wait for the story in real time. */
async function openStory(page: Page, paragraph = 1): Promise<void> {
  await page.clock.install();
  await openStartScreen(page);
  await page.getByRole('button', { name: 'Begin' }).click();
  await expectParagraph(page, en, 1);
  for (let number = 2; number <= paragraph; number++) {
    await page.clock.runFor(INTRO_PARAGRAPH_DURATION_MS);
    await expectParagraph(page, en, number);
  }
}

const playedAudio = (page: Page) =>
  page.evaluate(() => {
    const audio = window.__playedAudio?.[0];
    return {
      plays: window.__playedAudio?.length ?? 0,
      muted: audio?.muted ?? false,
      volume: audio?.volume ?? null,
    };
  });

// The start screen

Given('a new save', async ({ page }) => {
  await seed(page, newSave());
});

Then('the intro start screen shows a title, Begin and Skip', async ({ page }) => {
  await expect(dialog(page).getByRole('heading', { name: 'Space Explorer 3D' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Begin' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
});

Given('the intro start screen', async ({ page }) => {
  await openStartScreen(page);
});

When('the player presses Begin', async ({ page }) => {
  await page.getByRole('button', { name: 'Begin' }).click();
});

Then('the first paragraph shows', async ({ page }) => {
  await expectParagraph(page, en, 1);
});

Then('music attempts to play', async ({ page }) => {
  expect((await playedAudio(page)).plays).toBe(1);
});

Then('the save records the intro as seen', async ({ page }) => {
  const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
  expect(save.introSeen).toBe(true);
});

When('the player presses Skip', async ({ page }) => {
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

When('the game is reloaded', async ({ page }) => {
  await page.reload();
});

Then('the intro shows again', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
});

Given('a save where the intro was seen', async ({ page }) => {
  await seed(page, newSave({ introSeen: true }));
});

Then('the level selector shows directly', async ({ page }) => {
  await expect(page.getByRole('article')).toHaveCount(12);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Begin' })).toHaveCount(0);
});

// The story

Given('the story is on paragraph {int}', async ({ page }, paragraph: number) => {
  await openStory(page, paragraph);
});

When('the paragraph duration passes', async ({ page }) => {
  await page.clock.runFor(INTRO_PARAGRAPH_DURATION_MS);
});

Then('paragraph {int} shows', async ({ page }, number: number) => {
  await expectParagraph(page, en, number);
});

When('the story reaches paragraph {int}', async ({ page }, paragraph: number) => {
  await openStory(page, paragraph);
});

Then('the active scene is {string}', async ({ page }, scene: string) => {
  await expect(page.getByTestId('intro-scene-active')).toHaveAttribute('data-scene', scene);
});

Given('the story is on the last paragraph', async ({ page }) => {
  await openStory(page, INTRO_PARAGRAPH_COUNT);
});

Then('the overlay dissolves', async ({ page }) => {
  await expect(dialog(page)).toHaveAttribute('data-exiting', 'true');
});

Then('the music fades out', async ({ page }) => {
  await page.clock.runFor(INTRO_EXIT_DURATION_MS / 2);
  const halfway = (await playedAudio(page)).volume!;
  expect(halfway).toBeLessThan(INTRO_AUDIO_VOLUME);
  expect(halfway).toBeGreaterThan(0);
  await page.clock.runFor(INTRO_EXIT_DURATION_MS / 2);
  await expect(dialog(page)).toHaveCount(0);
  expect((await playedAudio(page)).volume).toBe(0);
});

// Mute

Given('the story is playing with music', async ({ page }) => {
  await openStory(page);
  expect((await playedAudio(page)).plays).toBe(1);
});

When('the player presses the mute toggle', async ({ page }) => {
  await page.getByRole('button', { name: 'Mute music' }).click();
});

Then('the music is muted and the story continues', async ({ page }) => {
  expect((await playedAudio(page)).muted).toBe(true);
  await page.clock.runFor(INTRO_PARAGRAPH_DURATION_MS);
  await expectParagraph(page, en, 2);
});

// A missing file

Given('the audio file cannot be loaded', async ({ page }) => {
  await page.route('**/audio/intro.mp3', (route) => route.abort());
  await page.clock.install();
  await seed(page, newSave());
  await page.goto('/');
});

Then('the story runs normally with no visible error', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await expectParagraph(page, en, 1);
  await page.clock.runFor(INTRO_PARAGRAPH_DURATION_MS);
  await expectParagraph(page, en, 2);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Replay

Given('the level selector and no mission running', async ({ page }) => {
  await seed(page, newSave({ introSeen: true }));
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(12);
});

When('the player presses Replay intro', async ({ page }) => {
  await page.getByRole('button', { name: 'Replay intro' }).click();
});

Then('the intro start screen shows', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
});

Given('a mission in progress', async ({ page }) => {
  await seed(page, newSave());
  await page.goto('/?level=1&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
});

Then('the Replay intro control is not shown', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Replay intro' })).toHaveCount(0);
});

// Reduced motion

Given('the system prefers reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

When('the intro plays', async ({ page }) => {
  await openStory(page);
});

Then('decorative animation is disabled', async ({ page }) => {
  const animations = await page.evaluate(() =>
    ['.intro__paragraph', '.intro-star', '.intro-stars--far', '.intro-planet2'].flatMap(
      (selector) =>
        [...document.querySelectorAll(selector)].map(
          (element) => getComputedStyle(element).animationName,
        ),
    ),
  );
  expect(animations.length).toBeGreaterThan(0);
  expect(new Set(animations)).toEqual(new Set(['none']));
});

Then('all paragraphs still show', async ({ page }) => {
  await expectParagraph(page, en, 1);
  for (let number = 2; number <= INTRO_PARAGRAPH_COUNT; number++) {
    await page.clock.runFor(INTRO_PARAGRAPH_DURATION_MS);
    await expectParagraph(page, en, number);
  }
});

// Language

Given('the language is Spanish', async ({ page }) => {
  await seed(page, {
    ...newSave(),
    settings: { ...newSave().settings, language: 'es' },
  });
});

When('the story plays', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Comenzar' }).click();
});

Then('the paragraphs are in Spanish', async ({ page }) => {
  await expectParagraph(page, es, 1);
  await page.clock.runFor(INTRO_PARAGRAPH_DURATION_MS);
  await expectParagraph(page, es, 2);
});

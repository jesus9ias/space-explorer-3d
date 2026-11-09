import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { levelById, REGION_SIZE } from '../../../src/content/levels';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

function saveWith(change: (save: Save) => Save = (save) => save): Save {
  return change(createNewSave({ language: 'en', theme: 'dark' }));
}

const completed = (lastId: number, save: Save): Save => ({
  ...save,
  levels: Object.fromEntries(
    Array.from({ length: lastId }, (_, i) => [
      i + 1,
      { completions: 1, bestScore: 0, bestTime: 0, stars: 0 },
    ]),
  ),
});

async function seedSave(page: Page, save: Save): Promise<void> {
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

const card = (page: Page, levelId: number) =>
  page.getByRole('article', { name: levelById(levelId).name });

let chosenLevel = 1;
let lastChoice: 'language' | 'theme' = 'language';

async function completeMission(page: Page, levelId: number): Promise<void> {
  await page.goto(`/?level=${levelId}&phase=surface&render=off`);
  await page.waitForFunction(() => window.dbg !== undefined);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'COMPLETE',
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    })),
  );
  await expect(page.getByRole('heading', { name: 'Mission complete' })).toBeVisible();
}

// Exit from pause

Given('a paused mission with a mineral in cargo', async ({ page }) => {
  await page.goto('/?phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      minerals: state.minerals.map((mineral, i) => ({ ...mineral, collected: i === 0 })),
    })),
  );
  await page.keyboard.press('Escape');
});

When('the player chooses Exit to missions', async ({ page }) => {
  await page.getByRole('button', { name: 'Exit to missions' }).click();
});

// Used as a When on a fresh page, and as a Then after leaving a mission.
Then('the level selector shows', async ({ page }) => {
  if (page.url() === 'about:blank') await page.goto('/');
  // One region's 12 cards show at a time (spec 18.2).
  await expect(page.getByRole('article')).toHaveCount(REGION_SIZE);
});

Then('storage has not changed', async ({ page }) => {
  const save = await readSave(page);
  expect(save?.storage?.minerals ?? {}).toEqual({});
  expect(save?.levels ?? {}).toEqual({});
});

// Level selector

Given('level {int} is locked', async ({ page }, levelId: number) => {
  chosenLevel = levelId;
  await seedSave(page, saveWith());
});

Then('the level {int} card shows a lock and an info button', async ({ page }, levelId: number) => {
  await expect(card(page, levelId).getByText('Locked')).toBeVisible();
  await expect(card(page, levelId).getByRole('button', { name: 'Info' })).toBeVisible();
});

Then('it has no play button', async ({ page }) => {
  await expect(card(page, chosenLevel).getByRole('button', { name: 'Play' })).toHaveCount(0);
});

When('the player opens its info', async ({ page }) => {
  await page.goto('/');
  await card(page, chosenLevel).getByRole('button', { name: 'Info' }).click();
});

Then(
  'the dossier shows the code, name, distance, mass, gravity and three lore paragraphs',
  async ({ page }) => {
    const level = levelById(chosenLevel);
    const dialog = page.getByRole('dialog', { name: level.name });
    await expect(dialog).toContainText(level.designation);
    await expect(dialog).toContainText(`${level.distanceLy} light years`);
    await expect(dialog).toContainText(`${level.massEarths}x Earth masses`);
    await expect(dialog).toContainText(`${level.gravity}x`);
    await expect(dialog.getByTestId('lore')).toHaveCount(3);
  },
);

Given(
  'level {int} has a best score of {int}, a best time of {int} seconds and {int} stars',
  async ({ page }, levelId: number, bestScore: number, bestTime: number, stars: number) => {
    await seedSave(
      page,
      saveWith((save) => ({
        ...save,
        levels: { [levelId]: { completions: 1, bestScore, bestTime, stars } },
      })),
    );
    chosenLevel = levelId;
  },
);

Then('the level {int} card shows those results', async ({ page }, levelId: number) => {
  const shown = card(page, levelId);
  await expect(shown).toContainText('Best score: 2450');
  await expect(shown).toContainText('Best time: 150 s');
  await expect(shown.getByLabel('2 of 3 stars')).toBeVisible();
});

Then('no numeric level id is visible', async ({ page }) => {
  // A level id would be a number standing alone. Measures always carry their units.
  const lone = await page.getByRole('article').evaluateAll((cards) =>
    cards.flatMap((element) =>
      [...element.querySelectorAll('*')]
        .filter((node) => node.children.length === 0)
        .map((node) => node.textContent?.trim() ?? '')
        .filter((text) => /^#?\d+$/.test(text)),
    ),
  );
  expect(lone).toEqual([]);
});

// The end of the campaign

Given('level {int} has never been completed', async ({ page }, levelId: number) => {
  chosenLevel = levelId;
  await seedSave(
    page,
    saveWith((save) => completed(levelId - 1, save)),
  );
});

When('level {int} is completed', async ({ page }, levelId: number) => {
  await completeMission(page, levelId);
  await page.getByRole('button', { name: 'Back to missions' }).click();
});

Then('a congratulations screen is shown', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Congratulations!' })).toBeVisible();
});

Given('the result screen of level {int} after completion', async ({ page }, levelId: number) => {
  await seedSave(
    page,
    saveWith((save) => completed(levelId - 1, save)),
  );
  await completeMission(page, levelId);
});

When('the player chooses Next planet', async ({ page }) => {
  await page.getByRole('button', { name: 'Next planet' }).click();
});

Then('the briefing of level {int} is shown', async ({ page }, levelId: number) => {
  await expect(page.getByRole('heading', { name: levelById(levelId).name })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Launch' })).toBeVisible();
});

// Saves and settings

Given('localStorage is not available', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
  });
});

Then('it can be played', async ({ page }) => {
  await card(page, 1).getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('button', { name: 'Launch' })).toBeVisible();
});

Then('a notice says progress will not be saved', async ({ page }) => {
  await expect(page.getByRole('status')).toContainText('will not be saved');
});

When('the player chooses Reset Progress in Settings', async ({ page }) => {
  await seedSave(
    page,
    saveWith((save) => completed(3, save)),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Reset progress' }).click();
});

Then('a confirmation is required before anything is erased', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Yes, erase everything' })).toBeVisible();
  expect(Object.keys((await readSave(page)).levels)).toHaveLength(3);
  await page.getByRole('button', { name: 'Yes, erase everything' }).click();
  await expect.poll(async () => (await readSave(page)).levels).toEqual({});
});

Given('the language is English', async ({ page }) => {
  await seedSave(page, saveWith());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Space Explorer 3D' })).toBeVisible();
});

When('the player switches to Spanish', async ({ page }) => {
  lastChoice = 'language';
  await page.getByRole('button', { name: 'Español' }).click();
});

Then('all visible text changes without a reload', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Explorador Espacial 3D' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajustes' })).toBeVisible();
  await expect(
    page.getByRole('article').first().getByRole('button', { name: 'Jugar' }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

When('the player switches the theme', async ({ page }) => {
  lastChoice = 'theme';
  await seedSave(page, saveWith());
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Light' }).click();
});

Then('the menus change theme', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe('rgb(244, 245, 250)');
});

Then('the choice is remembered', async ({ page }) => {
  await page.reload();
  if (lastChoice === 'language') {
    await expect(page.getByRole('heading', { name: 'Explorador Espacial 3D' })).toBeVisible();
  } else {
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  }
});

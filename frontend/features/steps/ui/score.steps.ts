import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { createNewSave, type Save } from '../../../src/meta/save';

const { Given, When, Then } = createBdd();

const SAVE_KEY = 'se3d_save';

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

const newSave = () => createNewSave({ language: 'en', theme: 'dark' });

async function completeMission(page: Page): Promise<void> {
  await page.goto('/?level=1&phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'COMPLETE',
      time: 100,
      fuel: state.params.fuel / 2,
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    })),
  );
  await expect(page.getByRole('heading', { name: 'Mission complete' })).toBeVisible();
}

// The result screen

Given('a completed mission', async ({ page }) => {
  await completeMission(page);
});

Then('the result screen shows each score component, the total and the stars', async ({ page }) => {
  const rows = page.getByRole('list', { name: 'Score' });
  await expect(rows.getByRole('listitem').filter({ hasText: 'Mission completed' })).toContainText(
    '+1000',
  );
  for (const label of [/Minerals/, /Modules in cargo/, /Fuel left/, /HP left/, /Under par/]) {
    await expect(rows.getByRole('listitem').filter({ hasText: label })).toBeVisible();
  }
  await expect(page.getByText(/^Total: \d+$/)).toBeVisible();
  await expect(page.getByRole('img', { name: /of 3 stars/ })).toBeVisible();
});

Then('it marks new records', async ({ page }) => {
  await expect(page.getByText('New best score')).toBeVisible();
  await expect(page.getByText('New best time')).toBeVisible();
});

// The leaderboard

Given('a save with results', async ({ page }) => {
  await seed(page, {
    ...newSave(),
    levels: {
      1: { completions: 2, bestScore: 2450, bestTime: 150, stars: 2 },
      2: { completions: 1, bestScore: 3000, bestTime: 200, stars: 1 },
    },
    topRuns: [
      { score: 3000, levelId: 2, time: 200, date: '2026-11-04', player: 'Ana' },
      { score: 2450, levelId: 1, time: 150, date: '2026-11-03', player: 'Ana' },
    ],
  });
});

When('the player opens the leaderboard', async ({ page }) => {
  await page.goto('/?render=off');
  await page.getByRole('button', { name: 'Leaderboard' }).click();
});

Then('it shows results by level, the top runs and the campaign total', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Leaderboard' });
  const byLevel = dialog.getByRole('table', { name: 'Best by planet' });
  await expect(byLevel.getByRole('row', { name: /Verdania/ })).toContainText('2450');
  await expect(byLevel.getByRole('row', { name: /Ferrum/ })).toContainText('3000');
  const topRuns = dialog.getByRole('table', { name: 'Top runs' });
  await expect(topRuns.getByRole('row').nth(1)).toContainText('Ferrum');
  await expect(topRuns.getByRole('row').nth(1)).toContainText('Ana');
  await expect(topRuns.getByRole('row').nth(1)).toContainText('2026-11-04');
  await expect(dialog).toContainText('Campaign total: 5450');
});

// Achievements

When('an achievement unlocks', async ({ page }) => {
  await seed(page, newSave());
  await completeMission(page);
});

Then('a toast shows its name', async ({ page }) => {
  const toast = page.getByTestId('achievement-toast').filter({ hasText: 'First Steps' });
  await expect(toast).toBeVisible();
});

Given('hopper is locked', async ({ page }) => {
  await seed(page, newSave());
});

When('the player opens Achievements', async ({ page }) => {
  await page.goto('/?render=off');
  await page.getByRole('button', { name: 'Achievements' }).click();
});

Then('it shows as {string}', async ({ page }, text: string) => {
  const dialog = page.getByRole('dialog', { name: 'Achievements' });
  // Frog, Rapid Disassembly and Diplomat (spec 7.9, 18.11).
  await expect(dialog.getByRole('listitem', { name: text })).toHaveCount(3);
  await expect(dialog).not.toContainText('Frog');
});

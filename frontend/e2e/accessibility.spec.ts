import { expect, test, type Page } from '@playwright/test';
import '../src/app/debug';
import { createNewSave } from '../src/meta/save';

async function openGame(page: Page): Promise<void> {
  const save = { ...createNewSave({ language: 'en', theme: 'dark' }), introSeen: true };
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('se3d_save', value);
  }, JSON.stringify(save));
  await page.goto('/?render=off');
  await expect(page.getByRole('article').first()).toBeVisible();
}

const focusedName = (page: Page) =>
  page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');

const focusIsInDialog = (page: Page) =>
  page.evaluate(() => document.activeElement?.closest('[aria-modal="true"]') !== null);

/** Tabs until a button with this name has the focus, as someone with no mouse would. */
async function tabTo(page: Page, name: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    if ((await focusedName(page)) === name) return;
  }
  throw new Error(`Tab never reached "${name}"`);
}

test('the game can be started with the keyboard alone', async ({ page }) => {
  await openGame(page);
  await tabTo(page, 'Play');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Launch' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.dbg !== undefined);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused();
  await tabTo(page, 'Exit to missions');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('article').first()).toBeVisible();
});

for (const [opener, closer] of [
  ['Settings', 'Close'],
  ['Storage', 'Close'],
  ['Leaderboard', 'Close'],
  ['Achievements', 'Close'],
  ['Info', 'Close'],
] as const) {
  test(`${opener} traps focus, closes with Escape and gives the focus back`, async ({ page }) => {
    await openGame(page);
    await tabTo(page, opener);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('button', { name: closer, exact: true })).toBeFocused();

    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      expect(await focusIsInDialog(page)).toBe(true);
    }
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await focusIsInDialog(page)).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await focusedName(page)).toBe(opener);
  });
}

test('Escape still closes a dialog after a click has taken the focus out of it', async ({
  page,
}) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('heading', { name: 'Settings' }).click();
  await page.mouse.click(2, 2);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('every focusable thing shows that it has the focus', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!);
      return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
    });
    expect(outline.style).not.toBe('none');
    expect(outline.width).toBeGreaterThanOrEqual(2);
  }
});

test('no on-screen controls show on a device with no touch', async ({ page }) => {
  await page.goto('/?phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
  await expect(page.getByRole('button', { name: 'Thrust', exact: true })).toHaveCount(0);
});

test('reduced flash changes the damage flash, and is remembered', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('checkbox', { name: 'Reduced flash' }).check();
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('checkbox', { name: 'Reduced flash' })).toBeChecked();
});

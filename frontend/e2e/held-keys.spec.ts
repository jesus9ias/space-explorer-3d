import { expect, test, type Page } from '@playwright/test';
import '../src/app/debug';

const resultHeading = (page: Page) => page.getByRole('heading', { name: 'Mission complete' });

async function completeMission(page: Page): Promise<void> {
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'COMPLETE',
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
    })),
  );
  await expect(resultHeading(page)).toBeVisible();
}

test.describe('Space held out of a mission', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?level=1&phase=surface&render=off');
    await page.waitForFunction(() => window.dbg !== undefined);
    await page.keyboard.down('Space');
    await completeMission(page);
  });

  test('the result screen stays through the auto-repeat and the release', async ({ page }) => {
    // Playwright marks every down after the first as a repeat.
    await page.keyboard.down('Space');
    await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    await page.waitForTimeout(100);
    await expect(resultHeading(page)).toBeVisible();
  });

  test('a fresh press then uses the focused button', async ({ page }) => {
    await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    await expect(resultHeading(page)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(resultHeading(page)).toHaveCount(0);
  });
});

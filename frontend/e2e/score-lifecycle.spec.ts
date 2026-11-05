import { expect, test, type Page } from '@playwright/test';
import '../src/app/debug';
import { createNewSave } from '../src/meta/save';

// The whole way from the running simulation to the save, with no ending set by hand.

const readSave = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('se3d_save') ?? 'null'));

async function seedExplosions(page: Page, explosions: number): Promise<void> {
  const save = { ...createNewSave({ language: 'en', theme: 'dark' }), stats: { explosions } };
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('se3d_save', value);
  }, JSON.stringify(save));
}

async function openSurface(page: Page): Promise<void> {
  await page.goto('/?level=1&phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
}

test('an explosion is counted at once, and earns boom with no other progress', async ({ page }) => {
  await seedExplosions(page, 9);
  await openSurface(page);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      lander: { ...state.lander, x: 0, z: 0, y: 200, vy: -200, parked: false },
    })),
  );

  await expect(page.getByTestId('achievement-toast')).toContainText('Rapid Disassembly', {
    timeout: 30000,
  });
  await expect(page.getByRole('heading', { name: 'Mission failed' })).toBeVisible({
    timeout: 30000,
  });
  const save = await readSave(page);
  expect(save.stats.explosions).toBe(10);
  expect(Object.keys(save.achievements)).toEqual(['boom']);
  expect(save.levels).toEqual({});
  expect(save.topRuns).toEqual([]);
});

test('a mission that escapes by itself records its score and its achievements', async ({
  page,
}) => {
  await seedExplosions(page, 0);
  await openSurface(page);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'ESCAPE',
      escapeArmed: true,
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
      lander: {
        ...state.lander,
        x: 0,
        z: 0,
        y: state.constants.START_ALTITUDE - 1,
        vy: 30,
        parked: false,
      },
    })),
  );

  await expect(page.getByRole('heading', { name: 'Mission complete' })).toBeVisible({
    timeout: 30000,
  });
  await expect(page.getByText(/^Total: \d+$/)).toBeVisible();
  const save = await readSave(page);
  expect(save.levels[1].completions).toBe(1);
  expect(save.levels[1].bestScore).toBeGreaterThan(0);
  expect(save.topRuns).toHaveLength(1);
  expect(save.achievements.first_steps).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

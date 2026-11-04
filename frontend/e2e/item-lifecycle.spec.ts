import { expect, test, type Page } from '@playwright/test';
import '../src/app/debug';

// The Done test of Stage 4 (spec 14): collect an item, die and lose it, replay and keep it.

const TANK = 'verdania.fuel_tank_1';

const save = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('se3d_save') ?? 'null'));

const collectTank = (page: Page) =>
  page.evaluate(
    (id) =>
      window.dbg!.setState((state) => ({
        ...state,
        items: state.items.map((item) => ({ ...item, collected: item.id === id })),
      })),
    TANK,
  );

const missionItems = (page: Page) =>
  page.evaluate(() => window.dbg!.state().items.map((item) => [item.id, item.collected]));

async function openMission(page: Page): Promise<void> {
  await page
    .getByRole('article', { name: 'Verdania' })
    .getByRole('button', { name: 'Play' })
    .click();
  await page.getByRole('button', { name: 'Launch' }).click();
  await page.waitForFunction(() => window.dbg !== undefined);
}

async function jumpToSurface(page: Page): Promise<void> {
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'SURFACE',
      orbit: { ...state.orbit, distance: state.orbit.goal, asteroids: [], pirates: [] },
      lander: { ...state.lander, y: 200, vx: 0, vy: 0, vz: 0, parked: false },
    })),
  );
}

test('an item is lost with the lander, and kept by a completed mission', async ({ page }) => {
  await page.goto('/?render=off');
  await openMission(page);
  await jumpToSurface(page);

  // Collect it, and crash.
  await collectTank(page);
  await expect(page.getByText('Cargo: 1 item (unconfirmed)')).toBeVisible();
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      lander: { ...state.lander, x: 0, z: 0, y: 200, vy: -200, parked: false },
    })),
  );
  await expect(page.getByRole('heading', { name: 'Mission failed' })).toBeVisible({
    timeout: 30000,
  });
  await expect(page.getByText(/Lost from cargo: 0 minerals, 1 items/)).toBeVisible();
  expect((await save(page))?.storage?.modules ?? []).toEqual([]);

  // Restart: the item is out there again.
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect.poll(() => missionItems(page)).toContainEqual([TANK, false]);

  // Collect it again, and complete the mission.
  await jumpToSurface(page);
  await collectTank(page);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'ESCAPE',
      escapeArmed: true,
      minerals: state.minerals.map((mineral) => ({ ...mineral, collected: true })),
      lander: { ...state.lander, x: 0, z: 0, y: state.constants.START_ALTITUDE - 1, vy: 30 },
    })),
  );
  await expect(page.getByRole('heading', { name: 'Mission complete' })).toBeVisible({
    timeout: 30000,
  });
  const kept = await save(page);
  expect(kept.storage.modules).toEqual(['fuel_tank_1']);
  expect(kept.storage.itemsCollected).toEqual([TANK]);

  // A replay no longer has the item, and the loadout can use it.
  await page.getByRole('button', { name: 'Replay' }).click();
  await page.getByRole('button', { name: /Aux Fuel Tank Mk I/ }).click();
  await expect(page.getByText('Fuel: 75')).toBeVisible();
  await page.getByRole('button', { name: 'Launch' }).click();
  await page.waitForFunction(() => window.dbg !== undefined);
  await expect.poll(() => missionItems(page)).not.toContainEqual([TANK, false]);
  expect(await page.evaluate(() => window.dbg!.state().fuel)).toBe(75);

  // It stays through a reload.
  await page.goto('/?render=off');
  await page.getByRole('button', { name: 'Storage' }).click();
  await page.getByRole('tab', { name: 'Modules' }).click();
  await expect(page.getByRole('listitem', { name: 'Aux Fuel Tank Mk I' })).toBeVisible();
});

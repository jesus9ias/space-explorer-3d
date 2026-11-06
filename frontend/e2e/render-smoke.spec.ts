import { expect, test, type Page } from '@playwright/test';
import '../src/app/debug';

// Meshes and shaders have no unit tests. This checks that they draw through every phase of a
// mission with no errors, on a software WebGL renderer (spec 3.6).

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function canvasHasPicture(page: Page): Promise<boolean> {
  const shot = await page.locator('canvas').screenshot();
  // A flat image compresses to very little.
  return shot.length > 5000;
}

async function waitForSteps(page: Page): Promise<void> {
  // The phase time moves on every step, while the mission clock waits for the launch to end.
  const before = await page.evaluate(() => window.dbg!.state().phaseTime);
  await expect.poll(() => page.evaluate(() => window.dbg!.state().phaseTime)).not.toBe(before);
}

test('a mission draws through every phase with no errors', async ({ page }) => {
  test.slow();
  const errors = await collectErrors(page);

  await page.goto('/?mission&god');
  await page.waitForFunction(() => window.dbg !== undefined, undefined, { timeout: 60000 });
  await waitForSteps(page);
  expect(await canvasHasPicture(page)).toBe(true);

  const jump = (y: number, vy: number, x = 0, z = 0) =>
    page.evaluate(
      ([height, speed, px, pz]) =>
        window.dbg!.setState((state) => ({
          ...state,
          phase: 'SURFACE',
          orbit: { ...state.orbit, distance: state.orbit.goal, asteroids: [], pirates: [] },
          lander: { ...state.lander, x: px!, y: height!, z: pz!, vx: 0, vy: speed!, parked: false },
        })),
      [y, vy, x, z],
    );

  // High above the planet, then low enough for the terrain to appear.
  await jump(600, 0);
  await waitForSteps(page);
  await jump(200, 0);
  await waitForSteps(page);
  expect(await canvasHasPicture(page)).toBe(true);

  // Far enough to make the worker build a new patch.
  await jump(30, 0, 150, 0);
  await waitForSteps(page);

  // Underwater.
  await jump(-8, 0, 85, 45);
  await waitForSteps(page);

  // A crash, its result screen, and a restart that puts the lander back together.
  await jump(10, -60);
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 60000 });
  await page.keyboard.press('KeyR');
  await expect.poll(() => page.evaluate(() => window.dbg!.state().phase)).toBe('DEPARTURE');
  await waitForSteps(page);
  expect(await canvasHasPicture(page)).toBe(true);

  expect(errors).toEqual([]);
});

import { expect, type CDPSession, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';
import { LEVELS } from '../../../src/content/levels';

const { Given, When, Then } = createBdd();

const sessions = new WeakMap<Page, CDPSession>();

/** Real touches, which the browser turns into pointer events as it does on a phone. */
async function touching(page: Page, name: string, during: () => Promise<void>): Promise<void> {
  const box = await page.getByRole('button', { name, exact: true }).boundingBox();
  const session = sessions.get(page)!;
  const point = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await during();
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const frame = (page: Page) => page.evaluate(() => window.dbg!.frame());

Given('a touch device', async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  sessions.set(page, session);
});

When('a mission starts', async ({ page }) => {
  const level = LEVELS.find((candidate) => candidate.tools.includes('laser'))!;
  await page.goto(`/?level=${level.id}&phase=surface&render=off`);
  await page.waitForFunction(() => window.dbg !== undefined);
});

Then('the on-screen controls are visible', async ({ page }) => {
  for (const name of ['Up', 'Down', 'Left', 'Right', 'Thrust', 'Laser', 'Radar', 'Pause']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
});

Then('they drive the same actions as the keyboard', async ({ page }) => {
  await touching(page, 'Right', async () => {
    await expect.poll(async () => (await frame(page)).moveX).toBe(1);
  });
  await expect.poll(async () => (await frame(page)).moveX).toBe(0);

  await touching(page, 'Up', async () => {
    await expect.poll(async () => (await frame(page)).moveY).toBe(1);
  });

  await touching(page, 'Laser', async () => {
    await expect.poll(async () => (await frame(page)).laser).toBe(true);
  });
  await expect.poll(async () => (await frame(page)).laser).toBe(false);

  await touching(page, 'Radar', async () => {
    await expect
      .poll(() => page.evaluate(() => window.dbg!.counts.RadarPulse ?? 0))
      .toBeGreaterThan(0);
  });

  await touching(page, 'Thrust', async () => {
    await expect.poll(() => page.evaluate(() => window.dbg!.counts.LiftedOff ?? 0)).toBe(1);
    expect((await frame(page)).thrust).toBe(true);
  });
  await expect.poll(async () => (await frame(page)).thrust).toBe(false);

  // Pause is a tap, not a hold: it acts when the finger lifts.
  await touching(page, 'Pause', async () => undefined);
  await expect.poll(() => page.evaluate(() => window.dbg!.paused())).toBe(true);
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
});
